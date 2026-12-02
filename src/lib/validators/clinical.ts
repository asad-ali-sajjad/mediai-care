import { z } from "zod";

export const medicationItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Medication name is required")
    .max(120, "Medication name is too long"),
  dosage: z
    .string()
    .trim()
    .min(1, "Dosage is required (e.g., 500mg)")
    .max(60),
  frequency: z
    .string()
    .trim()
    .min(1, "Frequency is required (e.g., 1-0-1 after meals)")
    .max(80),
  durationDays: z
    .number()
    .int()
    .min(1, "Duration must be at least 1 day")
    .max(365, "Duration cannot exceed 365 days"),
  instructions: z.string().trim().max(250).optional(),
});

export const saveClinicalNoteSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required"),
  chiefComplaint: z
    .string()
    .trim()
    .min(2, "Chief complaint is required")
    .max(500),
  diagnosisText: z
    .string()
    .trim()
    .min(2, "Primary diagnosis is required")
    .max(500),
  vitals: z
    .object({
      bloodPressure: z.string().trim().max(20).optional(),
      temperatureF: z.string().trim().max(15).optional(),
      pulseBpm: z.string().trim().max(15).optional(),
      weightKg: z.string().trim().max(15).optional(),
    })
    .optional(),
  clinicalNotes: z.string().trim().max(4000).optional(),
  medications: z.array(medicationItemSchema).max(25).default([]),
  advice: z.string().trim().max(2000).optional(),
  followUpDays: z.number().int().min(1).max(365).optional(),
  completeVisit: z.boolean().default(false),
});

export const allowedMimeTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedMimeType = (typeof allowedMimeTypes)[number];

export const uploadDocumentMetaSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required"),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z
    .string()
    .refine(
      (val): val is AllowedMimeType =>
        (allowedMimeTypes as readonly string[]).includes(val),
      { message: "Only PDF, JPG, PNG, and WebP files are allowed" }
    ),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024, "File size cannot exceed 10 MB"),
  type: z.enum(["REPORT", "PRESCRIPTION", "SKIN_IMAGE", "OTHER"]),
});

export type MedicationItemInput = z.infer<typeof medicationItemSchema>;
export type SaveClinicalNoteInput = z.infer<typeof saveClinicalNoteSchema>;
export type UploadDocumentMetaInput = z.infer<typeof uploadDocumentMetaSchema>;