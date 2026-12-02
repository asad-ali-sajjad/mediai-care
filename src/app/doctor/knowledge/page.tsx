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
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Clinical Decision Support · pgvector RAG
          </span>
          <h1 className="mt-1 font-serif-editorial text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Clinical Knowledge & Protocol Assistant
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Semantic retrieval over vetted clinic guidelines with verifiable
            citations.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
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