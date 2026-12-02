import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  askKnowledgeQuestionSchema,
  ingestKnowledgeDocSchema,
} from "@/lib/validators/knowledge";
import {
  buildNormalizedEmbedding1024,
  chunkClinicalText,
  toPgVectorLiteral,
} from "@/lib/rag/chunker";
import { ChatRole, Prisma, Role } from "@prisma/client";

const PROMPT_VERSION = "rag-clinical-v1.0";
const MIN_SIMILARITY_THRESHOLD = 0.12;

export type RetrievedCitation = {
  chunkId: string;
  docId: string;
  title: string;
  source: string | null;
  ordinal: number;
  similarity: number;
  excerpt: string;
};

type RawVectorSearchRow = {
  chunkId: string;
  docId: string;
  docTitle: string;
  docSource: string | null;
  ordinal: number;
  content: string;
  similarity: number;
};

function assertKnowledgeAdminAccess(
  actor: { role: Role; clinicId: string | null },
  targetClinicId: string | null
) {
  if (actor.role === Role.SUPER_ADMIN) return;
  if (!targetClinicId || actor.clinicId !== targetClinicId) {
    throw new Error("TENANT_FORBIDDEN");
  }
}

/**
 * Ingests a clinical protocol or guideline, splits it into overlapping chunks,
 * computes 1024-dimensional embeddings, and persists them in PostgreSQL pgvector.
 */
export async function ingestKnowledgeDocument(rawInput: unknown) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);
  const input = ingestKnowledgeDocSchema.parse(rawInput);

  const resolvedClinicId =
    actor.role === Role.SUPER_ADMIN
      ? input.clinicId ?? null
      : actor.clinicId;

  if (actor.role !== Role.SUPER_ADMIN && !resolvedClinicId) {
    throw new Error("CLINIC_ID_REQUIRED");
  }

  assertKnowledgeAdminAccess(actor, resolvedClinicId);

  const chunks = chunkClinicalText(input.content, 850, 150);
  if (chunks.length === 0) {
    throw new Error("EMPTY_DOCUMENT_CONTENT");
  }

  const doc = await db.$transaction(async (tx) => {
    const createdDoc = await tx.knowledgeDoc.create({
      data: {
        clinicId: resolvedClinicId,
        title: input.title,
        source: input.source,
        version: 1,
        approved: input.approved,
        archived: false,
      },
    });

    for (const chunk of chunks) {
      const createdChunk = await tx.knowledgeChunk.create({
        data: {
          docId: createdDoc.id,
          ordinal: chunk.ordinal,
          content: chunk.content,
        },
      });

      const embedding = buildNormalizedEmbedding1024(chunk.content);
      const vectorLiteral = toPgVectorLiteral(embedding);

      await tx.$executeRaw`
        UPDATE "KnowledgeChunk"
        SET "embedding" = ${vectorLiteral}::vector(1024)
        WHERE "id" = ${createdChunk.id}
      `;
    }

    await tx.auditLog.create({
      data: {
        clinicId: resolvedClinicId,
        actorId: actor.id,
        action: "knowledge.ingest",
        targetType: "KnowledgeDoc",
        targetId: createdDoc.id,
        meta: {
          title: createdDoc.title,
          chunkCount: chunks.length,
          approved: createdDoc.approved,
        },
      },
    });

    return createdDoc;
  });

  return {
    success: true,
    docId: doc.id,
    chunkCount: chunks.length,
  };
}

/**
 * Approves or unapproves a KnowledgeDoc so only vetted protocols are cited by RAG.
 */
export async function setKnowledgeDocApproval(params: {
  docId: string;
  approved: boolean;
}) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);

  const existing = await db.knowledgeDoc.findUnique({
    where: { id: params.docId },
    select: { id: true, clinicId: true, title: true },
  });

  if (!existing) {
    throw new Error("DOCUMENT_NOT_FOUND");
  }

  assertKnowledgeAdminAccess(actor, existing.clinicId);

  await db.$transaction(async (tx) => {
    await tx.knowledgeDoc.update({
      where: { id: existing.id },
      data: { approved: params.approved },
    });

    await tx.auditLog.create({
      data: {
        clinicId: existing.clinicId,
        actorId: actor.id,
        action: params.approved ? "knowledge.approve" : "knowledge.unapprove",
        targetType: "KnowledgeDoc",
        targetId: existing.id,
        meta: { title: existing.title },
      },
    });
  });

  return { success: true };
}

/**
 * Archives a KnowledgeDoc so outdated clinical guidelines are excluded from retrieval.
 */
export async function archiveKnowledgeDoc(docId: string) {
  const actor = await requireActor([Role.CLINIC_ADMIN, Role.SUPER_ADMIN]);

  const existing = await db.knowledgeDoc.findUnique({
    where: { id: docId },
    select: { id: true, clinicId: true, title: true },
  });

  if (!existing) {
    throw new Error("DOCUMENT_NOT_FOUND");
  }

  assertKnowledgeAdminAccess(actor, existing.clinicId);

  await db.$transaction(async (tx) => {
    await tx.knowledgeDoc.update({
      where: { id: existing.id },
      data: { archived: true, approved: false },
    });

    await tx.auditLog.create({
      data: {
        clinicId: existing.clinicId,
        actorId: actor.id,
        action: "knowledge.archive",
        targetType: "KnowledgeDoc",
        targetId: existing.id,
        meta: { title: existing.title },
      },
    });
  });

  return { success: true };
}

/**
 * Synthesizes a grounded clinical answer strictly from retrieved protocol chunks,
 * optionally delegating to AI_SERVICE_URL when configured.
 */
async function synthesizeGroundedAnswer(
  question: string,
  citations: RetrievedCitation[]
): Promise<string> {
  const aiServiceUrl = process.env.AI_SERVICE_URL?.replace(/\/$/, "");
  const aiServiceSecret = process.env.AI_SERVICE_SECRET ?? "";

  if (aiServiceUrl) {
    try {
      const res = await fetch(`${aiServiceUrl}/api/v1/rag/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(aiServiceSecret
            ? { Authorization: `Bearer ${aiServiceSecret}` }
            : {}),
        },
        body: JSON.stringify({
          question,
          contexts: citations.map((c, idx) => ({
            citationIndex: idx + 1,
            title: c.title,
            source: c.source,
            content: c.excerpt,
          })),
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        if (data.answer && data.answer.trim().length > 0) {
          return data.answer.trim();
        }
      }
    } catch {
      // Fall back cleanly to deterministic extractive synthesis below
    }
  }

  const lines: string[] = [
    "Based on approved clinic clinical protocols, here is the relevant guidance:",
    "",
  ];

  citations.forEach((cite, idx) => {
    const sourceTag = cite.source ? ` (${cite.source})` : "";
    lines.push(
      `[${idx + 1}] **${cite.title}**${sourceTag}: ${cite.excerpt}`
    );
    lines.push("");
  });

  lines.push(
    "⚕️ *Clinical Note: Verify patient-specific contraindications and vital signs before finalizing treatment.*"
  );

  return lines.join("\n").trim();
}

/**
 * Queries approved KnowledgeChunks using pgvector cosine similarity,
 * logs the conversation in ChatSession / ChatMessage, and returns cited answers.
 */
export async function askClinicalKnowledgeAssistant(rawInput: unknown) {
  const actor = await requireActor([
    Role.DOCTOR,
    Role.CLINIC_ADMIN,
    Role.SUPER_ADMIN,
  ]);
  const input = askKnowledgeQuestionSchema.parse(rawInput);

  // 1. Resolve or create ChatSession owned by the current user
  let session = input.sessionId
    ? await db.chatSession.findUnique({
        where: { id: input.sessionId },
        select: { id: true, userId: true, clinicId: true },
      })
    : null;

  if (!session || session.userId !== actor.id) {
    session = await db.chatSession.create({
      data: {
        userId: actor.id,
        clinicId: actor.clinicId ?? null,
      },
      select: { id: true, userId: true, clinicId: true },
    });
  }

  // 2. Persist the clinician's USER message
  await db.chatMessage.create({
    data: {
      sessionId: session.id,
      role: ChatRole.USER,
      content: input.question,
      promptVersion: PROMPT_VERSION,
    },
  });

  // 3. Embed question and search approved platform + clinic KnowledgeChunks via pgvector
  const queryVec = buildNormalizedEmbedding1024(input.question);
  const queryLiteral = toPgVectorLiteral(queryVec);
  const clinicScope = actor.clinicId ?? null;

  const rawMatches = await db.$queryRaw<RawVectorSearchRow[]>`
    SELECT
      c."id" AS "chunkId",
      d."id" AS "docId",
      d."title" AS "docTitle",
      d."source" AS "docSource",
      c."ordinal" AS "ordinal",
      c."content" AS "content",
      (1 - (c."embedding" <=> ${queryLiteral}::vector(1024)))::float8 AS "similarity"
    FROM "KnowledgeChunk" c
    INNER JOIN "KnowledgeDoc" d ON d."id" = c."docId"
    WHERE d."approved" = true
      AND d."archived" = false
      AND c."embedding" IS NOT NULL
      AND (d."clinicId" IS NULL OR d."clinicId" = ${clinicScope})
    ORDER BY c."embedding" <=> ${queryLiteral}::vector(1024) ASC
    LIMIT 4
  `;

  const relevantMatches = rawMatches.filter(
    (row) => Number(row.similarity) >= MIN_SIMILARITY_THRESHOLD
  );

  // 4. Abstain safely if no approved protocol matches the query
  if (relevantMatches.length === 0) {
    const abstentionText =
      "🛑 No matching clinical guidance was found in approved clinic or platform protocols for this question. Please consult standard medical references or ask your Clinic Administrator to publish and approve a protocol covering this topic.";

    const safetyFlags: Prisma.InputJsonObject = {
      grounded: false,
      abstained: true,
      reason: "NO_MATCHING_APPROVED_CHUNKS",
    };

    const assistantMsg = await db.chatMessage.create({
      data: {
        sessionId: session.id,
        role: ChatRole.ASSISTANT,
        content: abstentionText,
        sources: [],
        safetyFlags,
        promptVersion: PROMPT_VERSION,
      },
    });

    return {
      success: true,
      sessionId: session.id,
      messageId: assistantMsg.id,
      answer: abstentionText,
      abstained: true,
      citations: [] as RetrievedCitation[],
    };
  }

  // 5. Build grounded citations and synthesize answer
  const citations: RetrievedCitation[] = relevantMatches.map((m) => ({
    chunkId: m.chunkId,
    docId: m.docId,
    title: m.docTitle,
    source: m.docSource,
    ordinal: m.ordinal,
    similarity: Number(Number(m.similarity).toFixed(3)),
    excerpt: m.content,
  }));

  const answerText = await synthesizeGroundedAnswer(input.question, citations);

  const sourcesJson: Prisma.InputJsonArray = citations.map((c) => ({
    chunkId: c.chunkId,
    docId: c.docId,
    title: c.title,
    source: c.source,
    ordinal: c.ordinal,
    similarity: c.similarity,
  }));

  const safetyFlags: Prisma.InputJsonObject = {
    grounded: true,
    abstained: false,
    citationCount: citations.length,
  };

  const assistantMsg = await db.chatMessage.create({
    data: {
      sessionId: session.id,
      role: ChatRole.ASSISTANT,
      content: answerText,
      sources: sourcesJson,
      safetyFlags,
      promptVersion: PROMPT_VERSION,
    },
  });

  return {
    success: true,
    sessionId: session.id,
    messageId: assistantMsg.id,
    answer: answerText,
    abstained: false,
    citations,
  };
}