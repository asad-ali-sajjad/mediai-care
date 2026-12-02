import { z } from "zod";

export const ingestKnowledgeDocSchema = z.object({
  clinicId: z.string().trim().min(1).nullable().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Document title must be at least 3 characters")
    .max(180, "Document title is too long"),
  source: z
    .string()
    .trim()
    .max(200, "Source reference is too long")
    .optional()
    .transform((v) => v || null),
  content: z
    .string()
    .trim()
    .min(30, "Protocol content must be at least 30 characters")
    .max(50000, "Document exceeds 50,000 character limit"),
  approved: z.boolean().default(true),
});

export const askKnowledgeQuestionSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  question: z
    .string()
    .trim()
    .min(3, "Please enter a question of at least 3 characters")
    .max(1500, "Question cannot exceed 1,500 characters"),
});

export type IngestKnowledgeDocInput = z.infer<typeof ingestKnowledgeDocSchema>;
export type AskKnowledgeQuestionInput = z.infer<
  typeof askKnowledgeQuestionSchema
>;