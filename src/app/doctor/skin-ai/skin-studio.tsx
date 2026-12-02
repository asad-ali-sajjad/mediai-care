"use client";

import { useState } from "react";
import {
  screenSkinImageAction,
  reviewSkinAssessmentAction,
} from "./actions";
import {
  SKIN_CLASS_LABELS,
  type SkinClassCode,
} from "@/lib/ai/skin-client";

export type ClinicPatientOption = {
  id: string;
  name: string;
  phone: string;
};

export type SerializedAssessment = {
  id: string;
  patientName: string;
  patientPhone: string;
  status: "REJECTED_QUALITY" | "PREDICTED" | "ABSTAINED" | "FAILED";
  riskBand: "LOW_CONCERN" | "REVIEW_RECOMMENDED" | "URGENT_REVIEW" | null;
  topClass: string | null;
  confidence: number | null;
  entropy: number | null;
  probabilities: Record<string, number> | null;
  anatomicalSite: string;
  documentId: string | null;
  qualityReason: string | null;
  latencyMs: number | null;
  createdAtIso: string;
  reviews: Array<{
    id: string;
    decision: string;
    comments: string | null;
    doctorName: string;
    reviewedAtIso: string;
  }>;
};

type ReviewDecisionOption =
  | "AGREE"
  | "OVERRIDE"
  | "UNCERTAIN"
  | "NEED_NEW_IMAGE"
  | "IN_PERSON_EXAM";

export function SkinStudio({
  patients,
  assessments,
  canSignOff,
}: {
  patients: ClinicPatientOption[];
  assessments: SerializedAssessment[];
  canSignOff: boolean;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<
    Record<string, ReviewDecisionOption>
  >({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleScreeningSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    setSubmitting(true);
    setFeedback(null);

    const res = await screenSkinImageAction(formData);
    setSubmitting(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `Screening complete — Status: ${res.status}${
          res.riskBand ? ` (${res.riskBand.replace("_", " ")})` : ""
        }`,
      });
      form.reset();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleReviewSubmit(assessmentId: string) {
    const decision = decisions[assessmentId] ?? "AGREE";
    const commentText = comments[assessmentId] ?? "";

    setReviewingId(assessmentId);
    setFeedback(null);

    const res = await reviewSkinAssessmentAction({
      assessmentId,
      decision,
      comments: commentText.trim() || undefined,
    });

    setReviewingId(null);

    if (res.success) {
      setFeedback({
        type: "success",
        text: "Clinician review signed off and logged to audit trail.",
      });
      setComments((prev) => ({ ...prev, [assessmentId]: "" }));
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  return (
    <div className="space-y-6">
      {/* Safety Governance Banner */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold text-amber-900">
          Clinical Decision Support Notice
        </p>
        <p className="mt-1 text-xs leading-relaxed text-amber-800">
          AI risk bands and class probabilities are triage aids only and never
          constitute a medical diagnosis. Every screening requires explicit
          patient consent and licensed clinician sign-off.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Card: New AI Screening Form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-serif-editorial text-xl font-semibold text-slate-900">
              New Skin-Lesion Screening
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Evaluates image quality, calibrated probabilities, and Shannon
              entropy abstention thresholds.
            </p>

            <form onSubmit={handleScreeningSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Select Patient *
                </label>
                <select
                  name="patientId"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Anatomical Site *
                </label>
                <input
                  type="text"
                  name="anatomicalSite"
                  required
                  placeholder="e.g., Left Forearm, Upper Back"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Age (Optional)
                  </label>
                  <input
                    type="number"
                    name="patientAge"
                    min={0}
                    max={120}
                    placeholder="e.g., 42"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Biological Sex
                  </label>
                  <select
                    name="patientSex"
                    defaultValue=""
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                  >
                    <option value="">Unspecified</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Clinical / Dermoscopic Photo *
                </label>
                <input
                  type="file"
                  name="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  required
                  className="mt-1.5 w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-teal-800 hover:file:bg-teal-100"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  JPG, PNG, or WebP · Max 8 MB
                </p>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="consentGranted"
                  required
                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  I confirm the patient has provided explicit informed consent
                  for AI-assisted skin lesion screening and secure vault storage.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || patients.length === 0}
                className="w-full rounded-lg bg-teal-800 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Analyzing Lesion…" : "Run AI Triage Screening"}
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Assessment Queue */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif-editorial text-xl font-semibold text-slate-900">
              Screening & Clinician Review Queue
            </h2>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {assessments.length} case{assessments.length !== 1 ? "s" : ""}
            </span>
          </div>

          {assessments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                No skin lesion screenings recorded yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Run a new screening using the form on the left.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {assessments.map((item) => {
                const topLabel =
                  item.topClass && item.topClass in SKIN_CLASS_LABELS
                    ? SKIN_CLASS_LABELS[item.topClass as SkinClassCode]
                    : item.topClass;

                const sortedProbs = item.probabilities
                  ? Object.entries(item.probabilities).sort(
                      (a, b) => b[1] - a[1]
                    )
                  : [];

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif-editorial text-lg font-semibold text-slate-900">
                          {item.patientName}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-500">
                          Site: {item.anatomicalSite} · {item.patientPhone}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.riskBand && (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
                              item.riskBand === "URGENT_REVIEW"
                                ? "border border-rose-200 bg-rose-50 text-rose-800"
                                : item.riskBand === "REVIEW_RECOMMENDED"
                                ? "border border-amber-200 bg-amber-50 text-amber-800"
                                : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {item.riskBand.replace("_", " ")}
                          </span>
                        )}

                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {item.status}
                        </span>
                      </div>
                    </div>

                    {/* Quality / Abstention Notices */}
                    {item.status === "REJECTED_QUALITY" && (
                      <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
                        <strong>Quality Gate Rejected:</strong>{" "}
                        {item.qualityReason ??
                          "Image did not pass clarity/resolution checks. Please capture a clearer photo."}
                      </div>
                    )}

                    {item.status === "ABSTAINED" && (
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                        <strong>Model Abstained (High Uncertainty):</strong>{" "}
                        Confidence ({((item.confidence ?? 0) * 100).toFixed(1)}%)
                        or Shannon entropy ({item.entropy}) crossed safety
                        thresholds. Mandatory specialist inspection required.
                      </div>
                    )}

                    {/* Prediction + Probability Bars */}
                    {topLabel && item.confidence !== null && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-semibold text-slate-900">
                            Top Pattern: {topLabel}
                          </span>
                          <span className="text-slate-600">
                            Confidence:{" "}
                            <strong>{(item.confidence * 100).toFixed(1)}%</strong>{" "}
                            · Entropy: <strong>{item.entropy ?? "N/A"}</strong>
                          </span>
                        </div>

                        {sortedProbs.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {sortedProbs.slice(0, 3).map(([code, prob]) => (
                              <div key={code} className="space-y-1">
                                <div className="flex justify-between text-xs text-slate-600">
                                  <span>
                                    {SKIN_CLASS_LABELS[code as SkinClassCode] ??
                                      code}
                                  </span>
                                  <span>{(prob * 100).toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-teal-700"
                                    style={{
                                      width: `${Math.min(100, prob * 100)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Image Vault Link */}
                    {item.documentId && (
                      <div className="mt-4">
                        <a
                          href={`/api/documents/${item.documentId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                        >
                          View Original Lesion Image
                          <svg
                            className="h-3.5 w-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                        </a>
                      </div>
                    )}

                    {/* Existing Reviews */}
                    {item.reviews.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Clinician Sign-Off History
                        </p>
                        {item.reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-950"
                          >
                            <span className="font-semibold">{rev.doctorName}</span>{" "}
                            marked{" "}
                            <strong>{rev.decision.replace("_", " ")}</strong>
                            {rev.comments ? ` — “${rev.comments}”` : ""}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Doctor Sign-Off Controls */}
                    {canSignOff && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        <label className="block text-xs font-semibold text-slate-700">
                          Clinician Review Decision
                        </label>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <select
                            value={decisions[item.id] ?? "AGREE"}
                            onChange={(e) =>
                              setDecisions((prev) => ({
                                ...prev,
                                [item.id]: e.target
                                  .value as ReviewDecisionOption,
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                          >
                            <option value="AGREE">Agree with Triage</option>
                            <option value="OVERRIDE">Override Assessment</option>
                            <option value="IN_PERSON_EXAM">
                              Schedule In-Person Dermoscopy
                            </option>
                            <option value="NEED_NEW_IMAGE">
                              Request New Image
                            </option>
                            <option value="UNCERTAIN">
                              Uncertain / Refer Specialist
                            </option>
                          </select>

                          <input
                            type="text"
                            placeholder="Clinical rationale / notes..."
                            value={comments[item.id] ?? ""}
                            onChange={(e) =>
                              setComments((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                          />

                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => handleReviewSubmit(item.id)}
                            className="inline-flex items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {reviewingId === item.id ? "Signing…" : "Sign Off"}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}