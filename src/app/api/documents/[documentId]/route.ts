import { NextResponse } from "next/server";
import { getAuthorizedDocumentUrl } from "@/server/services/clinical";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ documentId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { documentId } = await context.params;

  try {
    const access = await getAuthorizedDocumentUrl(documentId);

    if (access.signedUrl) {
      return NextResponse.redirect(access.signedUrl, 302);
    }

    return NextResponse.json({
      ok: true,
      sandbox: true,
      message:
        "Document metadata verified in vault. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to stream binary files.",
      fileName: access.fileName,
      mimeType: access.mimeType,
      storagePath: access.storagePath,
    });
  } catch (err: unknown) {
    const code = err instanceof Error ? err.message : "ACCESS_ERROR";
    const status =
      code === "UNAUTHENTICATED"
        ? 401
        : code === "DOCUMENT_ACCESS_DENIED"
        ? 403
        : code === "DOCUMENT_NOT_FOUND"
        ? 404
        : 500;

    return NextResponse.json({ ok: false, error: code }, { status });
  }
}