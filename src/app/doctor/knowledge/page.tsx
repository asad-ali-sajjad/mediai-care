import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import {
  KnowledgeStudio,
  type ChatCitationItem,
  type SerializedChatMessage,
  type SerializedKnowledgeDoc,
} from "./knowledge-studio";

export const dynamic = "force-dynamic";

export default async function ClinicalKnowledgePage() {
  let actor;
  try {
    actor = await requireActor(["DOCTOR", "CLINIC_ADMIN", "SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const canManageDocs =
    actor.role === "CLINIC_ADMIN" || actor.role === "SUPER_ADMIN";

  const [rawDocs, latestSession] = await Promise.all([
    db.knowledgeDoc.findMany({
      where: {
        archived: false,
        ...(canManageDocs ? {} : { approved: true }),
        OR: [
          { clinicId: null },
          ...(actor.clinicId ? [{ clinicId: actor.clinicId }] : []),
        ],
      },
      include: {
        _count: { select: { chunks: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    db.chatSession.findFirst({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
          take: 30,
        },
      },
    }),
  ]);

  const docs: SerializedKnowledgeDoc[] = rawDocs.map((d) => ({
    id: d.id,
    title: d.title,
    source: d.source,
    version: d.version,
    approved: d.approved,
    isPlatformWide: d.clinicId === null,
    chunkCount: d._count.chunks,
    createdAtIso: d.createdAt.toISOString(),
  }));

  const initialMessages: SerializedChatMessage[] = (
    latestSession?.messages ?? []
  ).map((m) => {
    const flags =
      m.safetyFlags &&
      typeof m.safetyFlags === "object" &&
      !Array.isArray(m.safetyFlags)
        ? (m.safetyFlags as Record<string, unknown>)
        : {};

    const rawSources = Array.isArray(m.sources) ? m.sources : [];
    const citations: ChatCitationItem[] = rawSources.flatMap((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return [];
      }
      const s = item as Record<string, unknown>;
      return [
        {
          chunkId: String(s.chunkId ?? ""),
          docId: String(s.docId ?? ""),
          title: String(s.title ?? "Clinical Protocol"),
          source: typeof s.source === "string" ? s.source : null,
          ordinal: typeof s.ordinal === "number" ? s.ordinal : 0,
          similarity: typeof s.similarity === "number" ? s.similarity : 0,
        },
      ];
    });

    return {
      id: m.id,
      role: m.role,
      content: m.content,
      abstained: Boolean(flags.abstained),
      citations,
      createdAtIso: m.createdAt.toISOString(),
    };
  });

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Clinical Decision Support • pgvector RAG
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            Clinical Knowledge &amp; Protocol Assistant
          </h1>
          <p className="text-xs text-gray-500">
            Semantic retrieval over vetted clinic guidelines with verifiable
            citations.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="rounded-lg border bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Back to Dashboard
        </Link>
      </header>

      <KnowledgeStudio
        docs={docs}
        initialSessionId={latestSession?.id ?? null}
        initialMessages={initialMessages}
        canManageDocs={canManageDocs}
        isSuperAdmin={actor.role === "SUPER_ADMIN"}
      />
    </main>
  );
}