import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

export const createWalkInSchema = z.object({
  doctorId: z.string().min(1, "Please select a doctor"),
  patientName: z
    .string()
    .trim()
    .min(2, "Patient name must be at least 2 characters")
    .max(100, "Patient name is too long"),
  phone: z
    .string()
    .min(7, "Phone number is required")
    .refine((val) => normalizePhone(val) !== null, {
      message: "Enter a valid phone number (e.g., 03001234567 or +923001234567)",
    })
    .transform((val) => normalizePhone(val)!),
  reason: z.string().trim().max(300).optional(),
});

export const updateQueueStatusSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required"),
  status: z.enum([
    "CHECKED_IN",
    "IN_PROGRESS",
    "COMPLETED",
    "NO_SHOW",
    "CANCELLED",
  ]),
});

export type CreateWalkInInput = z.infer<typeof createWalkInSchema>;
export type UpdateQueueStatusInput = z.infer<typeof updateQueueStatusSchema>;