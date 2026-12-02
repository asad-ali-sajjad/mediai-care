"use client";

import { useState } from "react";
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
          ? "✅ Consultation saved & marked COMPLETED!"
          : "✅ Clinical draft saved successfully!",
      });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleFileUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("appointmentId", appointmentId);

    setUploading(true);
    setFeedback(null);

    const res = await uploadClinicalFileAction(formData);
    setUploading(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: "🔐 File uploaded securely to private vault!",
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
          className={`rounded-xl border p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Vitals Card */}
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-gray-900">
          💓 Patient Vitals
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-gray-600">
              Blood Pressure
            </label>
            <input
              type="text"
              placeholder="120/80 mmHg"
              value={bloodPressure}
              onChange={(e) => setBloodPressure(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">
              Temperature (°F)
            </label>
            <input
              type="text"
              placeholder="98.6"
              value={temperatureF}
              onChange={(e) => setTemperatureF(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">
              Pulse (BPM)
            </label>
            <input
              type="text"
              placeholder="76"
              value={pulseBpm}
              onChange={(e) => setPulseBpm(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">
              Weight (kg)
            </label>
            <input
              type="text"
              placeholder="70"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* SOAP Notes & Diagnosis Card */}
      <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-gray-900">
          🩺 Clinical Assessment & Diagnosis
        </h2>

        <div>
          <label className="block text-xs font-semibold text-gray-700">
            Chief Complaint *
          </label>
          <input
            type="text"
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            className="mt-1 w-full rounded-lg border p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700">
            Doctor Diagnosis *
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Acute Viral Pharyngitis"
            value={diagnosisText}
            onChange={(e) => setDiagnosisText(e.target.value)}
            className="mt-1 w-full rounded-lg border p-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700">
            Clinical Examination Notes
          </label>
          <textarea
            rows={3}
            placeholder="Physical exam findings, history, observations..."
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border p-2 text-sm"
          />
        </div>
      </section>

      {/* Digital Prescription Builder */}
      <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-gray-900">
          💊 Prescription & Care Plan
        </h2>

        <div className="grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            placeholder="Medicine (e.g., Panadol)"
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            className="rounded-lg border p-2 text-sm sm:col-span-4"
          />
          <input
            type="text"
            placeholder="Dosage (500mg)"
            value={medDosage}
            onChange={(e) => setMedDosage(e.target.value)}
            className="rounded-lg border p-2 text-sm sm:col-span-2"
          />
          <input
            type="text"
            placeholder="Freq (1-0-1)"
            value={medFrequency}
            onChange={(e) => setMedFrequency(e.target.value)}
            className="rounded-lg border p-2 text-sm sm:col-span-2"
          />
          <input
            type="number"
            min={1}
            placeholder="Days"
            value={medDays}
            onChange={(e) => setMedDays(e.target.value)}
            className="rounded-lg border p-2 text-sm sm:col-span-2"
          />
          <button
            type="button"
            onClick={handleAddMedication}
            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2"
          >
            + Add Rx
          </button>
        </div>

        <input
          type="text"
          placeholder="Optional medication instructions (e.g., Take after meals)"
          value={medInstructions}
          onChange={(e) => setMedInstructions(e.target.value)}
          className="w-full rounded-lg border p-2 text-xs"
        />

        {medications.length > 0 && (
          <div className="space-y-2">
            {medications.map((m, idx) => (
              <div
                key={`${m.name}-${idx}`}
                className="flex items-center justify-between rounded-lg border bg-indigo-50/50 px-3 py-2 text-xs"
              >
                <span>
                  <strong>{m.name}</strong> — {m.dosage} • {m.frequency} ({m.durationDays}d)
                  {m.instructions ? ` — ${m.instructions}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveMedication(idx)}
                  className="font-semibold text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <label className="block text-xs font-semibold text-gray-700">
              General Advice / Stored Prescription Summary
            </label>
            <textarea
              rows={2}
              placeholder="Hydration, rest, dietary guidance..."
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-gray-700">
              Schedule Follow-Up (Days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              placeholder="e.g., 7"
              value={followUpDays}
              onChange={(e) => setFollowUpDays(e.target.value)}
              className="mt-1 w-full rounded-lg border p-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t pt-4">
          <button
            type="button"
            disabled={saving || !diagnosisText.trim()}
            onClick={() => handleSave(false)}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>

          <button
            type="button"
            disabled={saving || !diagnosisText.trim()}
            onClick={() => handleSave(true)}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? "Completing..." : "Save & Complete Visit"}
          </button>
        </div>
      </section>

      {/* Private File Vault Uploader */}
      <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-gray-900">
            🔐 Private Clinical File Vault
          </h2>
          <p className="text-xs text-gray-500">
            Upload lab reports or scanned prescriptions (PDF, JPG, PNG, WebP • Max 10 MB).
          </p>
        </div>

        <form onSubmit={handleFileUpload} className="flex flex-wrap items-center gap-3">
          <select
            name="type"
            defaultValue="REPORT"
            className="rounded-lg border bg-white p-2 text-xs font-medium"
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
            className="text-xs text-gray-700"
          />

          <button
            type="submit"
            disabled={uploading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {uploading ? "Encrypting & Uploading..." : "Upload to Vault"}
          </button>
        </form>

        {documents.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-lg border bg-gray-50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-gray-900">{doc.fileName}</span>
                  <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold">
                    {doc.type}
                  </span>
                </div>
                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 hover:underline"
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