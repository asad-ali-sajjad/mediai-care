"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import {
  archiveKnowledgeDoc,
  askClinicalKnowledgeAssistant,
  ingestKnowledgeDocument,
  setKnowledgeDocApproval,
  type RetrievedCitation,
} from "@/server/services/knowledge";

function formatError(err: unknown, fallback: string): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? fallback;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}

export async function publishProtocolAction(input: {
  clinicId?: string | null;
  title: string;
  source?: string;
  content: string;
  approved: boolean;
}) {
  try {
    const res = await ingestKnowledgeDocument(input);
    revalidatePath("/doctor/knowledge");
    return {
      success: true as const,
      docId: res.docId,
      chunkCount: res.chunkCount,
    };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "FAILED_TO_PUBLISH_PROTOCOL"),
    };
  }
}

export async function toggleProtocolApprovalAction(params: {
  docId: string;
  approved: boolean;
}) {
  try {
    await setKnowledgeDocApproval(params);
    revalidatePath("/doctor/knowledge");
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "FAILED_TO_UPDATE_APPROVAL"),
    };
  }
}

export async function archiveProtocolAction(docId: string) {
  try {
    await archiveKnowledgeDoc(docId);
    revalidatePath("/doctor/knowledge");
    return { success: true as const };
  } catch (err: unknown) {
    return {
      success: false as const,
      error: formatError(err, "FAILED_TO_ARCHIVE_PROTOCOL"),
    };
  }
}

export async function askAssistantAction(input: {
  sessionId?: string;
  question: string;
}): Promise<
  | {
      success: true;
      sessionId: string;
      messageId: string;
      answer: string;
      abstained: boolean;
      citations: RetrievedCitation[];
    }
  | {
      success: false;
      error: string;
    }
> {
  try {
    const res = await askClinicalKnowledgeAssistant(input);
    revalidatePath("/doctor/knowledge");
    return {
      success: true,
      sessionId: res.sessionId,
      messageId: res.messageId,
      answer: res.answer,
      abstained: res.abstained,
      citations: res.citations,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatError(err, "ASSISTANT_QUERY_FAILED"),
    };
  }
}