import { z } from "zod";

export const allowedSkinMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedSkinMimeType = (typeof allowedSkinMimeTypes)[number];

export const runSkinScreeningSchema = z.object({
  clinicId: z.string().min(1, "Clinic ID is required"),
  patientId: z.string().min(1, "Patient selection is required"),
  appointmentId: z.string().optional(),
  anatomicalSite: z
    .string()
    .trim()
    .min(2, "Anatomical site is required (e.g., Left Forearm)")
    .max(80),
  patientAge: z.number().int().min(0).max(120).optional(),
  patientSex: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
  consentGranted: z.boolean().refine((val) => val === true, {
    message: "Explicit patient consent is required before AI skin screening",
  }),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z
    .string()
    .refine(
      (val): val is AllowedSkinMimeType =>
        (allowedSkinMimeTypes as readonly string[]).includes(val),
      { message: "Only JPG, PNG, and WebP clinical images are supported" }
    ),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(8 * 1024 * 1024, "Skin lesion image cannot exceed 8 MB"),
});

export const submitClinicianReviewSchema = z.object({
  assessmentId: z.string().min(1, "Assessment ID is required"),
  decision: z.enum([
    "AGREE",
    "OVERRIDE",
    "UNCERTAIN",
    "NEED_NEW_IMAGE",
    "IN_PERSON_EXAM",
  ]),
  comments: z
    .string()
    .trim()
    .max(2000, "Review comments cannot exceed 2000 characters")
    .optional(),
});

export type RunSkinScreeningInput = z.infer<typeof runSkinScreeningSchema>;
export type SubmitClinicianReviewInput = z.infer<
  typeof submitClinicianReviewSchema
>;