"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/landing/Icon";
import {
  archiveProtocolAction,
  askAssistantAction,
  publishProtocolAction,
  toggleProtocolApprovalAction,
} from "./actions";

const serif = "font-[family-name:var(--font-serif)]";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

export type SerializedKnowledgeDoc = {
  id: string;
  title: string;
  source: string | null;
  version: number;
  approved: boolean;
  isPlatformWide: boolean;
  chunkCount: number;
  createdAtIso: string;
};

export type ChatCitationItem = {
  chunkId: string;
  docId: string;
  title: string;
  source: string | null;
  ordinal: number;
  similarity: number;
  excerpt?: string;
};

export type SerializedChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "TOOL";
  content: string;
  abstained: boolean;
  citations: ChatCitationItem[];
  createdAtIso: string;
};

const SAMPLE_PROTOCOL = {
  title: "Pigmented Skin Lesion Triage & Dermoscopy Escalation SOP",
  source: "MediAI Clinical Governance v2.1",
  content: `1. Primary Triage Assessment: All pigmented skin lesions presenting with asymmetry, irregular borders, color variegation, diameter greater than 6mm, or recent evolution (ABCDE criteria) must undergo dermoscopic imaging and licensed clinician evaluation.

2. Urgent Specialist Escalation: Any lesion flagged as URGENT_REVIEW by AI triage or exhibiting a calibrated melanoma probability above 35% requires an in-person dermoscopy consultation within 48 hours and biopsy consideration.

3. Handling Model Abstention: When AI screening returns ABSTAINED due to low confidence (< 60%) or elevated Shannon entropy (> 1.35), clinicians must not rely on automated risk bands and should schedule a direct physical examination or capture a higher-resolution dermoscopic photograph.`,
};

export function KnowledgeStudio({
  docs,
  initialSessionId,
  initialMessages,
  canManageDocs,
  isSuperAdmin,
}: {
  docs: SerializedKnowledgeDoc[];
  initialSessionId: string | null;
  initialMessages: SerializedChatMessage[];
  canManageDocs: boolean;
  isSuperAdmin: boolean;
}) {
  const [sessionId, setSessionId] = useState<string | undefined>(
    initialSessionId ?? undefined
  );
  const [messages, setMessages] =
    useState<SerializedChatMessage[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);

  const chatThreadRef = useRef<HTMLDivElement | null>(null);

  // Protocol Ingestion Form State
  const [showPublishForm, setShowPublishForm] = useState(docs.length === 0);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [content, setContent] = useState("");
  const [approved, setApproved] = useState(true);
  const [publishPlatformWide, setPublishPlatformWide] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [optimisticApproval, setOptimisticApproval] = useState<
    Record<string, boolean>
  >({});
  const [optimisticArchived, setOptimisticArchived] = useState<
    Record<string, boolean>
  >({});

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Scroll chat thread smoothly whenever messages update
  useEffect(() => {
    const el = chatThreadRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length, asking]);

  // Reconcile optimistic approval overrides with fresh server props
  useEffect(() => {
    setOptimisticApproval((prev) => {
      if (Object.keys(prev).length === 0) return prev;
      const next: Record<string, boolean> = {};
      for (const doc of docs) {
        if (typeof prev[doc.id] === "boolean" && prev[doc.id] !== doc.approved) {
          next[doc.id] = prev[doc.id];
        }
      }
      return next;
    });
  }, [docs]);

  const visibleDocs = useMemo(
    () =>
      docs
        .filter((d) => !optimisticArchived[d.id])
        .map((d) => ({
          ...d,
          approved:
            typeof optimisticApproval[d.id] === "boolean"
              ? optimisticApproval[d.id]
              : d.approved,
        })),
    [docs, optimisticApproval, optimisticArchived]
  );

  function handleFillSample() {
    setTitle(SAMPLE_PROTOCOL.title);
    setSource(SAMPLE_PROTOCOL.source);
    setContent(SAMPLE_PROTOCOL.content);
    setApproved(true);
  }

  async function handlePublishSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (publishing) return;
    setPublishing(true);
    setFeedback(null);

    const res = await publishProtocolAction({
      clinicId: isSuperAdmin && publishPlatformWide ? null : undefined,
      title,
      source: source.trim() || undefined,
      content,
      approved,
    });

    setPublishing(false);

    if (res.success) {
      setFeedback({
        type: "success",
        text: `Protocol indexed into ${res.chunkCount} pgvector chunks.`,
      });
      setTitle("");
      setSource("");
      setContent("");
      setShowPublishForm(false);
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleToggleApproval(docId: string, nextApproved: boolean) {
    if (busyDocId) return;
    setBusyDocId(docId);
    setOptimisticApproval((prev) => ({ ...prev, [docId]: nextApproved }));
    setFeedback(null);

    const res = await toggleProtocolApprovalAction({
      docId,
      approved: nextApproved,
    });

    setBusyDocId(null);
    if (!res.success) {
      setOptimisticApproval((prev) => {
        const copy = { ...prev };
        delete copy[docId];
        return copy;
      });
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleArchive(docId: string) {
    if (busyDocId) return;
    setBusyDocId(docId);
    setOptimisticArchived((prev) => ({ ...prev, [docId]: true }));
    setFeedback(null);

    const res = await archiveProtocolAction(docId);
    setBusyDocId(null);

    if (res.success) {
      setFeedback({ type: "success", text: "Protocol archived." });
    } else {
      setOptimisticArchived((prev) => {
        const copy = { ...prev };
        delete copy[docId];
        return copy;
      });
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || asking) return;

    const optimisticUserMsg: SerializedChatMessage = {
      id: `temp_${Date.now()}`,
      role: "USER",
      content: trimmed,
      abstained: false,
      citations: [],
      createdAtIso: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setQuestion("");
    setAsking(true);
    setFeedback(null);

    const res = await askAssistantAction({
      sessionId,
      question: trimmed,
    });

    setAsking(false);

    if (res.success) {
      setSessionId(res.sessionId);
      const assistantMsg: SerializedChatMessage = {
        id: res.messageId,
        role: "ASSISTANT",
        content: res.answer,
        abstained: res.abstained,
        citations: res.citations,
        createdAtIso: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  }

  return (
    <div className="space-y-6">
      {/* Grounding Governance Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-teal-950">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-800 text-white">
          <Icon name="shield" className="h-4 w-4" />
        </div>
        <div>
          <p className="font-semibold text-teal-900">
            Grounded Clinical RAG Policy
          </p>
          <p className="mt-1 text-xs leading-relaxed text-teal-800">
            Answers are retrieved exclusively from approved clinic and platform
            protocols via{" "}
            <code className="rounded bg-teal-100 px-1.5 py-0.5 font-mono text-[11px] font-medium">
              pgvector
            </code>
            . If no approved document covers a query, the assistant automatically
            abstains rather than guessing.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm font-medium shadow-sm ${
            feedback.type === "success"
              ? "border-teal-200 bg-teal-50 text-teal-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            <Icon
              name={feedback.type === "success" ? "check" : "shield"}
              className={`h-4 w-4 shrink-0 ${
                feedback.type === "success" ? "text-teal-700" : "text-rose-700"
              }`}
            />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left Column: Grounded Clinical Assistant Chat */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2
                  className={`${serif} text-xl font-semibold text-slate-900`}
                >
                  Clinical Guidelines Assistant
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Query triage SOPs, follow-up rules, and clinic protocols with
                  verifiable citations.
                </p>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionId(undefined);
                    setMessages([]);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  New Session
                </button>
              )}
            </div>

            {/* Chat Thread */}
            <div
              ref={chatThreadRef}
              className="mt-5 max-h-[460px] space-y-3 overflow-y-auto pr-1"
            >
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No questions asked in this session yet
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Try asking:{" "}
                    <button
                      type="button"
                      onClick={() =>
                        setQuestion(
                          "What should I do when skin AI returns ABSTAINED or URGENT_REVIEW?"
                        )
                      }
                      className="font-semibold text-teal-800 hover:text-teal-900 hover:underline"
                    >
                      “What should I do when skin AI returns ABSTAINED or
                      URGENT_REVIEW?”
                    </button>
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`space-y-2.5 rounded-xl border p-4 text-sm ${
                      msg.role === "USER"
                        ? "ml-6 border-teal-200 bg-teal-50/60 text-slate-900"
                        : msg.abstained
                        ? "mr-4 border-amber-200 bg-amber-50/70 text-amber-950"
                        : "mr-4 border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <span>
                        {msg.role === "USER"
                          ? "Clinician Query"
                          : "Grounded RAG Response"}
                      </span>
                      {msg.role === "ASSISTANT" && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            msg.abstained
                              ? "bg-amber-200 text-amber-900"
                              : "bg-teal-100 text-teal-800"
                          }`}
                        >
                          {msg.abstained ? "ABSTAINED" : "CITED"}
                        </span>
                      )}
                    </div>

                    <p className="whitespace-pre-line leading-relaxed">
                      {msg.content}
                    </p>

                    {msg.citations.length > 0 && (
                      <div className="space-y-2 border-t border-slate-200/80 pt-3">
                        <p className="text-[11px] font-semibold text-slate-600">
                          Verified Protocol Sources
                        </p>
                        {msg.citations.map((cite, idx) => (
                          <div
                            key={`${cite.chunkId}-${idx}`}
                            className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700"
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-teal-800">
                              <span>
                                [{idx + 1}] {cite.title} (Section #
                                {cite.ordinal + 1})
                              </span>
                              <span className="shrink-0 font-mono">
                                Match: {(cite.similarity * 100).toFixed(0)}%
                              </span>
                            </div>
                            {cite.source && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                Ref: {cite.source}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {asking && (
                <div className="mr-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-500">
                  Searching approved clinical protocols…
                </div>
              )}
            </div>

            {/* Question Input Form */}
            <form
              onSubmit={handleAskSubmit}
              className="mt-5 flex gap-2 border-t border-slate-100 pt-4"
            >
              <input
                type="text"
                required
                placeholder="Ask a clinical protocol or triage question..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="inline-flex items-center justify-center rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {asking ? "Searching…" : "Ask RAG"}
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Approved Knowledge Documents & Admin Ingestion */}
        <section className="space-y-5 lg:col-span-5">
          {canManageDocs && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className={`${serif} text-lg font-semibold text-slate-900`}>
                  Publish Clinical Protocol
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPublishForm((prev) => !prev)}
                  className="text-xs font-semibold text-teal-800 hover:text-teal-900 hover:underline"
                >
                  {showPublishForm ? "Hide Form" : "+ New Document"}
                </button>
              </div>

              {showPublishForm && (
                <form onSubmit={handlePublishSubmit} className="mt-4 space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleFillSample}
                      className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
                    >
                      Fill Sample Dermatology SOP
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Protocol Title <span className="text-teal-700">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Hypertension Triage Guideline"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Reference / Source (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., WHO Primary Care SOP 2026"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Guideline Content <span className="text-teal-700">*</span>
                    </label>
                    <textarea
                      rows={5}
                      required
                      placeholder="Paste clinical protocol text to chunk and index into pgvector..."
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-wrap gap-5 text-xs text-slate-700">
                    <label className="flex cursor-pointer items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={approved}
                        onChange={(e) => setApproved(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                      />
                      Approve immediately for RAG
                    </label>

                    {isSuperAdmin && (
                      <label className="flex cursor-pointer items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={publishPlatformWide}
                          onChange={(e) =>
                            setPublishPlatformWide(e.target.checked)
                          }
                          className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                        />
                        Platform-wide (All Clinics)
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={publishing}
                    className="w-full rounded-lg bg-teal-800 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {publishing
                      ? "Chunking & Indexing Vectors…"
                      : "Index Protocol into pgvector"}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Indexed Documents List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className={`${serif} text-lg font-semibold text-slate-900`}>
                Indexed Knowledge Base
              </h2>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                {visibleDocs.length} doc{visibleDocs.length !== 1 ? "s" : ""}
              </span>
            </div>

            {visibleDocs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No protocols indexed yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {canManageDocs
                    ? "Use the form above to publish your first clinical protocol."
                    : "Ask your Clinic Administrator to publish approved guidelines."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900">
                          {doc.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {doc.source || "Internal SOP"} •{" "}
                          <span className="font-mono">{doc.chunkCount}</span>{" "}
                          chunks •{" "}
                          {doc.isPlatformWide ? "Platform-Wide" : "Clinic SOP"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          doc.approved
                            ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                            : "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                        }`}
                      >
                        {doc.approved ? "APPROVED" : "DRAFT"}
                      </span>
                    </div>

                    {canManageDocs && (
                      <div className="mt-3 flex gap-4 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          disabled={busyDocId === doc.id}
                          onClick={() =>
                            handleToggleApproval(doc.id, !doc.approved)
                          }
                          className="text-xs font-semibold text-teal-800 hover:text-teal-900 hover:underline disabled:opacity-50"
                        >
                          {doc.approved ? "Unapprove" : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={busyDocId === doc.id}
                          onClick={() => handleArchive(doc.id)}
                          className="text-xs font-semibold text-rose-700 hover:text-rose-800 hover:underline disabled:opacity-50"
                        >
                          Archive
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}