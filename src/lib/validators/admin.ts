import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

const time24Regex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const updateClinicSettingsSchema = z.object({
  clinicId: z.string().min(1, "Clinic ID is required"),
  name: z.string().trim().min(2, "Clinic name must be at least 2 characters").max(120),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined))
    .refine((val) => !val || normalizePhone(val) !== null, {
      message: "Enter a valid phone number (e.g., 03001234567 or +923001234567)",
    })
    .transform((val) => (val ? normalizePhone(val)! : null)),
  email: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val.toLowerCase() : null))
    .refine((val) => val === null || z.string().email().safeParse(val).success, {
      message: "Enter a valid clinic email address",
    }),
  address: z.string().trim().max(250).optional().transform((v) => v || null),
  city: z.string().trim().max(80).optional().transform((v) => v || null),
  timezone: z.string().trim().min(2).max(60).default("Asia/Karachi"),
  cancelWindowHrs: z.number().int().min(0).max(168),
  advanceBookingDays: z.number().int().min(1).max(365),
  minLeadMinutes: z.number().int().min(0).max(1440),
  noShowGraceMinutes: z.number().int().min(0).max(180),
  publicBookingEnabled: z.boolean(),
});

export const updateDoctorConfigSchema = z.object({
  clinicId: z.string().min(1, "Clinic ID is required"),
  doctorId: z.string().min(1, "Doctor ID is required"),
  fee: z.number().int().min(0, "Consultation fee cannot be negative").max(500000),
  slotMinutes: z.number().int().min(5).max(120),
  acceptsOnline: z.boolean(),
  videoEnabled: z.boolean(),
  isActive: z.boolean(),
});

export const createDoctorShiftSchema = z
  .object({
    clinicId: z.string().min(1, "Clinic ID is required"),
    doctorId: z.string().min(1, "Doctor ID is required"),
    weekday: z.number().int().min(0).max(6),
    startTime: z.string().regex(time24Regex, "Use 24-hour HH:mm format (e.g., 09:00)"),
    endTime: z.string().regex(time24Regex, "Use 24-hour HH:mm format (e.g., 14:00)"),
  })
  .refine((data) => data.startTime < data.endTime, {
    message: "Shift end time must be later than start time",
    path: ["endTime"],
  });

export const createDoctorLeaveSchema = z
  .object({
    clinicId: z.string().min(1, "Clinic ID is required"),
    doctorId: z.string().min(1, "Doctor ID is required"),
    startDate: z.string().regex(isoDateRegex, "Select a valid start date"),
    endDate: z.string().regex(isoDateRegex, "Select a valid end date"),
    reason: z.string().trim().max(250).optional(),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: "Leave end date must be on or after start date",
    path: ["endDate"],
  });

export const recordPaymentSchema = z.object({
  clinicId: z.string().min(1, "Clinic ID is required"),
  appointmentId: z.string().min(1, "Appointment selection is required"),
  amount: z.number().int().positive("Amount must be greater than 0 PKR").max(1000000),
  kind: z.enum(["PAYMENT", "REFUND"]),
  method: z.enum(["CASH", "CARD", "ONLINE", "OTHER"]),
  note: z.string().trim().max(250).optional(),
});

export type UpdateClinicSettingsInput = z.infer<typeof updateClinicSettingsSchema>;
export type UpdateDoctorConfigInput = z.infer<typeof updateDoctorConfigSchema>;
export type CreateDoctorShiftInput = z.infer<typeof createDoctorShiftSchema>;
export type CreateDoctorLeaveInput = z.infer<typeof createDoctorLeaveSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;