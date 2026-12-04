import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/session";
import { Icon } from "@/components/landing/Icon";
import {
  KnowledgeStudio,
  type ChatCitationItem,
  type SerializedChatMessage,
  type SerializedKnowledgeDoc,
} from "./knowledge-studio";

export const dynamic = "force-dynamic";

const serif = "font-[family-name:var(--font-serif)]";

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
      select: {
        id: true,
        title: true,
        source: true,
        version: true,
        approved: true,
        clinicId: true,
        createdAt: true,
        _count: { select: { chunks: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    db.chatSession.findFirst({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        messages: {
          select: {
            id: true,
            role: true,
            content: true,
            safetyFlags: true,
            sources: true,
            createdAt: true,
          },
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
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
              <Icon name="file" className="h-3.5 w-3.5" />
              Clinical Decision Support • pgvector RAG
            </span>
            <h1
              className={`${serif} text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl`}
            >
              Clinical Knowledge &amp; Protocol Assistant
            </h1>
            <p className="text-xs text-slate-500">
              Semantic retrieval over vetted clinic guidelines with verifiable
              citations.
            </p>
          </div>

          <Link
            href="/dashboard"
            prefetch={true}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <span aria-hidden="true">←</span>
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <KnowledgeStudio
          docs={docs}
          initialSessionId={latestSession?.id ?? null}
          initialMessages={initialMessages}
          canManageDocs={canManageDocs}
          isSuperAdmin={actor.role === "SUPER_ADMIN"}
        />
      </main>
    </div>
  );
}