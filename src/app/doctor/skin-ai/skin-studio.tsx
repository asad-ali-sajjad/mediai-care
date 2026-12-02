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
  const [decisions, setDecisions] = useState<Record<string, ReviewDecisionOption>>({});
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
        text: `🧠 Screening complete — Status: ${res.status}${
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
        text: "✅ Clinician review signed off and logged to audit trail.",
      });
      setComments((prev) => ({ ...prev, [assessmentId]: "" }));
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  return (
    <div className="space-y-6">
      {/* Safety Governance Banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <strong>⚕️ Clinical Decision Support Notice:</strong> AI risk bands and
        class probabilities are triage aids only and never constitute a medical
        diagnosis. Every screening requires explicit patient consent and
        licensed clinician sign-off.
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

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Card: New AI Screening Form */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              🔬 New Skin-Lesion Screening
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Evaluates image quality, calibrated probabilities, and Shannon
              entropy abstention thresholds.
            </p>

            <form onSubmit={handleScreeningSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Select Patient *
                </label>
                <select
                  name="patientId"
                  required
                  className="mt-1 w-full rounded-lg border bg-white p-2 text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Anatomical Site *
                </label>
                <input
                  type="text"
                  name="anatomicalSite"
                  required
                  placeholder="e.g., Left Forearm, Upper Back"
                  className="mt-1 w-full rounded-lg border p-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Age (Optional)
                  </label>
                  <input
                    type="number"
                    name="patientAge"
                    min={0}
                    max={120}
                    placeholder="e.g., 42"
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700">
                    Biological Sex
                  </label>
                  <select
                    name="patientSex"
                    defaultValue=""
                    className="mt-1 w-full rounded-lg border bg-white p-2 text-sm"
                  >
                    <option value="">Unspecified</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700">
                  Clinical / Dermoscopic Photo *
                </label>
                <input
                  type="file"
                  name="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  required
                  className="mt-1 w-full text-xs text-gray-700"
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  JPG, PNG, or WebP • Max 8 MB
                </p>
              </div>

              <label className="flex items-start gap-2 rounded-lg border bg-gray-50 p-3 text-xs text-gray-700">
                <input
                  type="checkbox"
                  name="consentGranted"
                  required
                  className="mt-0.5 rounded border-gray-300"
                />
                <span>
                  I confirm the patient has provided explicit informed consent
                  for AI-assisted skin lesion screening and secure vault storage.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || patients.length === 0}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? "Analyzing Lesion..." : "Run AI Triage Screening"}
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Stacked Assessment & Clinician Review Cards */}
        <section className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-bold text-gray-900">
            📋 Screening & Clinician Review Queue ({assessments.length})
          </h2>

          {assessments.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
              No skin lesion screenings recorded at this clinic yet.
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
                  <div
                    key={item.id}
                    className="space-y-3 rounded-xl border bg-white p-5 shadow-sm"
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-gray-900">
                          {item.patientName}
                        </h3>
                        <p className="text-xs text-gray-500">
                          📍 Site: {item.anatomicalSite} • 📞 {item.patientPhone}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.riskBand && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                              item.riskBand === "URGENT_REVIEW"
                                ? "bg-red-100 text-red-800"
                                : item.riskBand === "REVIEW_RECOMMENDED"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {item.riskBand.replace("_", " ")}
                          </span>
                        )}

                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {item.status}
                        </span>
                      </div>
                    </div>

                    {/* Quality Rejection or Abstention Notice */}
                    {item.status === "REJECTED_QUALITY" && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                        ⚠️ <strong>Quality Gate Rejected:</strong>{" "}
                        {item.qualityReason ??
                          "Image did not pass clarity/resolution checks. Please capture a clearer photo."}
                      </div>
                    )}

                    {item.status === "ABSTAINED" && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        🛑 <strong>Model Abstained (High Uncertainty):</strong>{" "}
                        Confidence ({((item.confidence ?? 0) * 100).toFixed(1)}%)
                        or Shannon entropy ({item.entropy}) crossed safety
                        thresholds. Mandatory specialist inspection required.
                      </div>
                    )}

                    {/* Calibrated Prediction & Probability Bars */}
                    {topLabel && item.confidence !== null && (
                      <div className="rounded-lg border bg-slate-50 p-3 text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            Top Pattern: {topLabel}
                          </span>
                          <span className="text-slate-600">
                            Confidence:{" "}
                            <strong>{(item.confidence * 100).toFixed(1)}%</strong>{" "}
                            • Entropy: <strong>{item.entropy ?? "N/A"}</strong>
                          </span>
                        </div>

                        {sortedProbs.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {sortedProbs.slice(0, 3).map(([code, prob]) => (
                              <div key={code} className="space-y-0.5">
                                <div className="flex justify-between text-[11px] text-slate-600">
                                  <span>
                                    {SKIN_CLASS_LABELS[code as SkinClassCode] ??
                                      code}
                                  </span>
                                  <span>{(prob * 100).toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-indigo-600"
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
                      <div>
                        <a
                          href={`/api/documents/${item.documentId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          🖼️ View Original Lesion Image (Signed URL) ↗
                        </a>
                      </div>
                    )}

                    {/* Existing Clinician Reviews */}
                    {item.reviews.length > 0 && (
                      <div className="space-y-1.5 border-t pt-3">
                        <p className="text-xs font-bold text-gray-800">
                          ✅ Clinician Sign-Off History
                        </p>
                        {item.reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs text-emerald-950"
                          >
                            <span className="font-bold">{rev.doctorName}</span>{" "}
                            marked <strong>{rev.decision.replace("_", " ")}</strong>
                            {rev.comments ? ` — "${rev.comments}"` : ""}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Doctor Sign-Off Controls */}
                    {canSignOff && (
                      <div className="space-y-2 border-t pt-3">
                        <label className="block text-xs font-semibold text-gray-700">
                          Clinician Review Decision
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={decisions[item.id] ?? "AGREE"}
                            onChange={(e) =>
                              setDecisions((prev) => ({
                                ...prev,
                                [item.id]: e.target
                                  .value as ReviewDecisionOption,
                              }))
                            }
                            className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium"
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
                            className="min-w-[180px] flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                          />

                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => handleReviewSubmit(item.id)}
                            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {reviewingId === item.id ? "Signing..." : "Sign Off"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}