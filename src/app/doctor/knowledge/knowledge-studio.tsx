"use client";

import { useState } from "react";
import {
  archiveProtocolAction,
  askAssistantAction,
  publishProtocolAction,
  toggleProtocolApprovalAction,
} from "./actions";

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

  // Protocol Ingestion Form State
  const [showPublishForm, setShowPublishForm] = useState(docs.length === 0);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [content, setContent] = useState("");
  const [approved, setApproved] = useState(true);
  const [publishPlatformWide, setPublishPlatformWide] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function handleFillSample() {
    setTitle(SAMPLE_PROTOCOL.title);
    setSource(SAMPLE_PROTOCOL.source);
    setContent(SAMPLE_PROTOCOL.content);
    setApproved(true);
  }

  async function handlePublishSubmit(e: React.FormEvent) {
    e.preventDefault();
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
        text: `📚 Protocol indexed into ${res.chunkCount} pgvector chunks!`,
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
    setBusyDocId(docId);
    setFeedback(null);

    const res = await toggleProtocolApprovalAction({
      docId,
      approved: nextApproved,
    });

    setBusyDocId(null);
    if (!res.success) {
      setFeedback({ type: "error", text: res.error });
    }
  }

  async function handleArchive(docId: string) {
    setBusyDocId(docId);
    setFeedback(null);

    const res = await archiveProtocolAction(docId);
    setBusyDocId(null);

    if (res.success) {
      setFeedback({ type: "success", text: "🗄️ Protocol archived." });
    } else {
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
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-950">
        <strong>🛡️ Grounded Clinical RAG Policy:</strong> Answers are retrieved
        exclusively from approved clinic and platform protocols via{" "}
        <code className="rounded bg-indigo-100 px-1 py-0.5">pgvector</code>. If
        no approved document covers a query, the assistant automatically
        abstains rather than guessing.
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Grounded Clinical Assistant Chat */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  💬 Ask Clinical Guidelines Assistant
                </h2>
                <p className="text-xs text-gray-500">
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
                  className="rounded-lg border px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  New Session
                </button>
              )}
            </div>

            {/* Chat Thread */}
            <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-gray-700">
                    No questions asked in this session yet
                  </p>
                  <p className="text-xs text-gray-500">
                    Try asking:{" "}
                    <button
                      type="button"
                      onClick={() =>
                        setQuestion(
                          "What should I do when skin AI returns ABSTAINED or URGENT_REVIEW?"
                        )
                      }
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      &ldquo;What should I do when skin AI returns ABSTAINED or
                      URGENT_REVIEW?&rdquo;
                    </button>
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-4 text-xs space-y-2 ${
                      msg.role === "USER"
                        ? "ml-8 border-indigo-200 bg-indigo-50/60 text-gray-900"
                        : msg.abstained
                        ? "mr-4 border-amber-200 bg-amber-50/70 text-amber-950"
                        : "mr-4 border-gray-200 bg-gray-50 text-gray-800"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      <span>
                        {msg.role === "USER"
                          ? "👨‍⚕️ Clinician Query"
                          : "🧠 Grounded RAG Response"}
                      </span>
                      {msg.role === "ASSISTANT" && (
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] ${
                            msg.abstained
                              ? "bg-amber-200 text-amber-900"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {msg.abstained ? "ABSTAINED" : "CITED"}
                        </span>
                      )}
                    </div>

                    <p className="whitespace-pre-line text-sm leading-relaxed">
                      {msg.content}
                    </p>

                    {msg.citations.length > 0 && (
                      <div className="space-y-1.5 border-t pt-2">
                        <p className="text-[11px] font-bold text-gray-600">
                          📎 Verified Protocol Sources:
                        </p>
                        {msg.citations.map((cite, idx) => (
                          <div
                            key={`${cite.chunkId}-${idx}`}
                            className="rounded-lg border bg-white p-2 text-[11px] text-gray-700"
                          >
                            <div className="flex items-center justify-between font-semibold text-indigo-700">
                              <span>
                                [{idx + 1}] {cite.title} (Section #
                                {cite.ordinal + 1})
                              </span>
                              <span>
                                Match: {(cite.similarity * 100).toFixed(0)}%
                              </span>
                            </div>
                            {cite.source && (
                              <p className="text-[10px] text-gray-400">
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
            </div>

            {/* Question Input Form */}
            <form onSubmit={handleAskSubmit} className="flex gap-2 border-t pt-3">
              <input
                type="text"
                required
                placeholder="Ask a clinical protocol or triage question..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="flex-1 rounded-lg border p-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {asking ? "Searching..." : "Ask RAG"}
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Approved Knowledge Documents & Admin Ingestion */}
        <section className="space-y-4 lg:col-span-5">
          {canManageDocs && (
            <div className="rounded-xl border bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900">
                  📥 Publish Clinical Protocol
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPublishForm((prev) => !prev)}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  {showPublishForm ? "Hide Form" : "+ New Document"}
                </button>
              </div>

              {showPublishForm && (
                <form onSubmit={handlePublishSubmit} className="space-y-3 pt-1">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleFillSample}
                      className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      ✨ Fill Sample Dermatology SOP
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      Protocol Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Hypertension Triage Guideline"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border p-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      Reference / Source (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., WHO Primary Care SOP 2026"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      className="mt-1 w-full rounded-lg border p-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700">
                      Guideline Content *
                    </label>
                    <textarea
                      rows={5}
                      required
                      placeholder="Paste clinical protocol text to chunk and index into pgvector..."
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className="mt-1 w-full rounded-lg border p-2 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-gray-700">
                    <label className="flex items-center gap-1.5 font-medium">
                      <input
                        type="checkbox"
                        checked={approved}
                        onChange={(e) => setApproved(e.target.checked)}
                      />
                      Approve immediately for RAG
                    </label>

                    {isSuperAdmin && (
                      <label className="flex items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={publishPlatformWide}
                          onChange={(e) =>
                            setPublishPlatformWide(e.target.checked)
                          }
                        />
                        Platform-wide (All Clinics)
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={publishing}
                    className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {publishing
                      ? "Chunking & Indexing Vectors..."
                      : "Index Protocol into pgvector"}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Indexed Documents List */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-gray-900">
              📚 Indexed Knowledge Base ({docs.length})
            </h2>

            {docs.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-xs text-gray-500">
                No protocols indexed yet.{" "}
                {canManageDocs
                  ? "Use the form above to publish your first clinical protocol."
                  : "Ask your Clinic Administrator to publish approved guidelines."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className="space-y-2 rounded-xl border bg-white p-4 text-xs shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-gray-900">{doc.title}</h3>
                        <p className="text-gray-500">
                          {doc.source || "Internal SOP"} • {doc.chunkCount}{" "}
                          chunks •{" "}
                          {doc.isPlatformWide ? "Platform-Wide" : "Clinic SOP"}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          doc.approved
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {doc.approved ? "APPROVED" : "DRAFT"}
                      </span>
                    </div>

                    {canManageDocs && (
                      <div className="flex gap-3 border-t pt-2">
                        <button
                          type="button"
                          disabled={busyDocId === doc.id}
                          onClick={() =>
                            handleToggleApproval(doc.id, !doc.approved)
                          }
                          className="font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                        >
                          {doc.approved ? "Unapprove" : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={busyDocId === doc.id}
                          onClick={() => handleArchive(doc.id)}
                          className="font-semibold text-red-600 hover:underline disabled:opacity-50"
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