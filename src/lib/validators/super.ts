import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const onboardClinicSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Clinic name must be at least 2 characters")
    .max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "URL slug must be at least 2 characters")
    .max(60)
    .regex(
      slugRegex,
      "Slug may only contain lowercase letters, numbers, and hyphens (e.g., lahore-skin-center)"
    ),
  city: z.string().trim().max(80).optional().transform((v) => v || null),
  address: z.string().trim().max(250).optional().transform((v) => v || null),
  clinicPhone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => !v || normalizePhone(v) !== null, {
      message: "Enter a valid clinic phone number",
    })
    .transform((v) => (v ? normalizePhone(v)! : null)),
  clinicEmail: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, {
      message: "Enter a valid clinic email address",
    }),
  timezone: z.string().trim().min(2).max(60).default("Asia/Karachi"),
  adminName: z
    .string()
    .trim()
    .min(2, "Administrator full name is required")
    .max(100),
  adminEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid administrator email"),
  adminPhone: z
    .string()
    .trim()
    .refine((v) => normalizePhone(v) !== null, {
      message: "Enter a valid administrator phone (e.g., 03001234567)",
    })
    .transform((v) => normalizePhone(v)!),
  adminPassword: z
    .string()
    .min(8, "Initial password must be at least 8 characters")
    .max(100),
});

export type OnboardClinicInput = z.infer<typeof onboardClinicSchema>;