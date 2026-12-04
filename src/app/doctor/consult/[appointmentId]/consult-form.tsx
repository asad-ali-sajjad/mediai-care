"use client";

import { useState } from "react";
import { Icon } from "@/components/landing/Icon";
import { saveVisitAction, uploadClinicalFileAction } from "./actions";
import type { MedicationItemInput } from "@/lib/validators/clinical";

type ExistingDoc = {
  id: string;
  fileName: string;
  type: string;
  sizeBytes: number;
  createdAtIso: string;
};

type InitialVisit = {
  diagnosisText: string;
  notes: string;
  advice: string;
  vitals: {
    bloodPressure?: string;
    temperatureF?: string;
    pulseBpm?: string;
    weightKg?: string;
  };
};

const inputBaseClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ConsultForm({
  appointmentId,
  initialReason,
  initialVisit,
  documents,
}: {
  appointmentId: string;
  initialReason: string;
  initialVisit: InitialVisit | null;
  documents: ExistingDoc[];
}) {
  const [chiefComplaint, setChiefComplaint] = useState(
    initialReason || "General consultation"
  );
  const [diagnosisText, setDiagnosisText] = useState(
    initialVisit?.diagnosisText ?? ""
  );
  const [clinicalNotes, setClinicalNotes] = useState(
    initialVisit?.notes ?? ""
  );
  const [advice, setAdvice] = useState(initialVisit?.advice ?? "");
  const [bloodPressure, setBloodPressure] = useState(
    initialVisit?.vitals.bloodPressure ?? ""
  );
  const [temperatureF, setTemperatureF] = useState(
    initialVisit?.vitals.temperatureF ?? ""
  );
  const [pulseBpm, setPulseBpm] = useState(
    initialVisit?.vitals.pulseBpm ?? ""
  );
  const [weightKg, setWeightKg] = useState(
    initialVisit?.vitals.weightKg ?? ""
  );
  const [followUpDays, setFollowUpDays] = useState<string>("");

  const [medications, setMedications] = useState<MedicationItemInput[]>([]);
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("1-0-1");
  const [medDays, setMedDays] = useState("5");
  const [medInstructions, setMedInstructions] = useState("");

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function handleAddMedication() {
    if (!medName.trim() || !medDosage.trim()) return;
    const days = Math.max(1, parseInt(medDays, 10) || 5);

    setMedications((prev) => [
      ...prev,
      {
        name: medName.trim(),
        dosage: medDosage.trim(),
        frequency: medFrequency.trim() || "1-0-1",
        durationDays: days,
        instructions: medInstructions.trim() || undefined,
      },
    ]);

    setMedName("");
    setMedDosage("");
    setMedInstructions("");
  }

  function handleRemoveMedication(index: number) {
    setMedications((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSave(completeVisit: boolean) {
    if (saving || !diagnosisText.trim()) return;
    setSaving(true);
    setFeedback(null);

    const parsedFollowUp = followUpDays ? parseInt(followUpDays, 10) : undefined;

    const res = await saveVisitAction({
      appointmentId,
      chiefComplaint,
      diagnosisText,
      vitals: {
        bloodPressure: bloodPressure || undefined,
        temperatureF: temperatureF || undefined,
        pulseBpm: pulseBpm || undefined,
        weightKg: weightKg || undefined,
      },
      clinicalNotes: clinicalNotes || undefined,
      medications,
      advice: advice || undefined,
      followUpDays:
        parsedFollowUp && parsedFollowUp > 0 ? parsedFollowUp : undefined,
      completeVisit,
    });

    setSaving(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: completeVisit
          ? "Consultation saved and marked as completed."
          : "Clinical draft saved successfully.",
      });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleFileUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading) return;

    const form = e.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("file");
    if (file instanceof File && file.size > 10 * 1024 * 1024) {
      setFeedback({
        type: "error",
        text: "File exceeds the 10 MB maximum upload limit.",
      });
      return;
    }

    formData.set("appointmentId", appointmentId);

    setUploading(true);
    setFeedback(null);

    const res = await uploadClinicalFileAction(formData);
    setUploading(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: "File uploaded securely to the private clinical vault.",
      });
      form.reset();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm font-medium shadow-sm ${
            feedback.type === "success"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            <Icon
              name={feedback.type === "success" ? "check" : "shield"}
              className={`h-4 w-4 shrink-0 ${
                feedback.type === "success" ? "text-teal-700" : "text-rose-700"
              }`}
            />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Vitals Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Icon name="pulse" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Patient Vitals
            </h2>
            <p className="text-xs text-slate-500">
              Baseline measurements recorded during intake or exam
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Blood Pressure
            </label>
            <input
              type="text"
              placeholder="120/80 mmHg"
              value={bloodPressure}
              onChange={(e) => setBloodPressure(e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Temperature (°F)
            </label>
            <input
              type="text"
              placeholder="98.6"
              value={temperatureF}
              onChange={(e) => setTemperatureF(e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Pulse (BPM)
            </label>
            <input
              type="text"
              placeholder="76"
              value={pulseBpm}
              onChange={(e) => setPulseBpm(e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Weight (kg)
            </label>
            <input
              type="text"
              placeholder="70"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className={inputBaseClass}
            />
          </div>
        </div>
      </section>

      {/* SOAP Notes & Diagnosis Card */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Icon name="file" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Clinical Assessment &amp; Diagnosis
            </h2>
            <p className="text-xs text-slate-500">
              Primary complaint, working diagnosis, and examination notes
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Chief Complaint <span className="text-teal-700">*</span>
          </label>
          <input
            type="text"
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            className={inputBaseClass}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Doctor Diagnosis <span className="text-teal-700">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Acute Viral Pharyngitis"
            value={diagnosisText}
            onChange={(e) => setDiagnosisText(e.target.value)}
            className={inputBaseClass}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Clinical Examination Notes
          </label>
          <textarea
            rows={3}
            placeholder="Physical exam findings, history, observations..."
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            className={inputBaseClass}
          />
        </div>
      </section>

      {/* Digital Prescription Builder */}
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Icon name="calendar" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Prescription &amp; Care Plan
            </h2>
            <p className="text-xs text-slate-500">
              Add medications, dosage schedules, patient advice, and follow-up window
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              placeholder="Medicine (e.g., Panadol)"
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 sm:col-span-4"
            />
            <input
              type="text"
              placeholder="Dosage (500mg)"
              value={medDosage}
              onChange={(e) => setMedDosage(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Freq (1-0-1)"
              value={medFrequency}
              onChange={(e) => setMedFrequency(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 sm:col-span-2"
            />
            <input
              type="number"
              min={1}
              placeholder="Days"
              value={medDays}
              onChange={(e) => setMedDays(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 sm:col-span-2"
            />
            <button
              type="button"
              onClick={handleAddMedication}
              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 sm:col-span-2"
            >
              + Add Rx
            </button>
          </div>

          <input
            type="text"
            placeholder="Optional medication instructions (e.g., Take after meals)"
            value={medInstructions}
            onChange={(e) => setMedInstructions(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          />
        </div>

        {medications.length > 0 && (
          <div className="space-y-2">
            {medications.map((m, idx) => (
              <div
                key={`${m.name}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-slate-800"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-900">{m.name}</span>
                  <span className="text-slate-400">—</span>
                  <span className="font-medium text-teal-900">{m.dosage}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-teal-200">
                    {m.frequency} • {m.durationDays}d
                  </span>
                  {m.instructions && (
                    <span className="text-slate-600">({m.instructions})</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveMedication(idx)}
                  className="shrink-0 font-semibold text-rose-700 transition-colors hover:text-rose-800 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <label className="block text-xs font-semibold text-slate-700">
              General Advice / Stored Prescription Summary
            </label>
            <textarea
              rows={2}
              placeholder="Hydration, rest, dietary guidance..."
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700">
              Schedule Follow-Up (Days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              placeholder="e.g., 7"
              value={followUpDays}
              onChange={(e) => setFollowUpDays(e.target.value)}
              className={inputBaseClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={saving || !diagnosisText.trim()}
            onClick={() => handleSave(false)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>

          <button
            type="button"
            disabled={saving || !diagnosisText.trim()}
            onClick={() => handleSave(true)}
            className="rounded-lg bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Completing..." : "Save & Complete Visit"}
          </button>
        </div>
      </section>

      {/* Private File Vault Uploader */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Icon name="lock" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Private Clinical File Vault
            </h2>
            <p className="text-xs text-slate-500">
              Upload lab reports or scanned prescriptions (PDF, JPG, PNG, WebP • Max 10 MB).
            </p>
          </div>
        </div>

        <form
          onSubmit={handleFileUpload}
          className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
        >
          <select
            name="type"
            defaultValue="REPORT"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          >
            <option value="REPORT">Lab Report</option>
            <option value="PRESCRIPTION">Scanned Prescription</option>
            <option value="SKIN_IMAGE">Clinical Photo</option>
            <option value="OTHER">Other Document</option>
          </select>

          <input
            type="file"
            name="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            required
            className="min-w-0 flex-1 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-teal-800 hover:file:bg-teal-100"
          />

          <button
            type="submit"
            disabled={uploading}
            className="rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? "Encrypting & Uploading..." : "Upload to Vault"}
          </button>
        </form>

        {documents.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs transition-colors hover:bg-white"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Icon name="file" className="h-4 w-4 shrink-0 text-teal-700" />
                  <span className="truncate font-semibold text-slate-900">
                    {doc.fileName}
                  </span>
                  <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {doc.type}
                  </span>
                  <span className="hidden shrink-0 font-mono text-[11px] text-slate-400 sm:inline">
                    {formatFileSize(doc.sizeBytes)}
                  </span>
                </div>
                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-semibold text-teal-800 transition-colors hover:text-teal-900 hover:underline"
                >
                  Open Signed URL ↗
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}