import { createHash } from "crypto";

const BUCKET_NAME = process.env.SUPABASE_STORAGE_BUCKET ?? "clinical-vault";

function getSupabaseStorageConfig() {
  const url =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return {
    url: url.replace(/\/$/, ""),
    serviceKey,
    configured: Boolean(url && serviceKey),
  };
}

export function computeSha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function buildVaultStoragePath(params: {
  clinicId: string;
  patientId: string;
  fileName: string;
}): string {
  const safeName = params.fileName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-100);
  return `${params.clinicId}/${params.patientId}/${Date.now()}_${safeName}`;
}

/**
 * Uploads binary file content to private Supabase Storage.
 * Falls back to sandbox mode if SUPABASE_SERVICE_ROLE_KEY is not yet configured.
 */
export async function uploadToPrivateVault(params: {
  storagePath: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<{ ok: boolean; sandbox?: boolean; error?: string }> {
  const cfg = getSupabaseStorageConfig();

  if (!cfg.configured) {
    console.info("[SANDBOX VAULT UPLOAD]", {
      bucket: BUCKET_NAME,
      path: params.storagePath,
      bytes: params.buffer.byteLength,
    });
    return { ok: true, sandbox: true };
  }

  try {
    const endpoint = `${cfg.url}/storage/v1/object/${BUCKET_NAME}/${params.storagePath}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
        "Content-Type": params.mimeType,
        "x-upsert": "true",
      },
      body: new Uint8Array(params.buffer),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `STORAGE_UPLOAD_${res.status}: ${errText}` };
    }

    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "STORAGE_NETWORK_ERROR",
    };
  }
}

/**
 * Generates a short-lived signed download URL (default: 5 minutes) for a private file.
 */
export async function createSignedVaultUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<{ ok: boolean; signedUrl?: string; sandbox?: boolean; error?: string }> {
  const cfg = getSupabaseStorageConfig();

  if (!cfg.configured) {
    return { ok: true, sandbox: true };
  }

  try {
    const endpoint = `${cfg.url}/storage/v1/object/sign/${BUCKET_NAME}/${storagePath}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `STORAGE_SIGN_${res.status}: ${errText}` };
    }

    const data = (await res.json()) as { signedURL?: string };
    if (!data.signedURL) {
      return { ok: false, error: "MISSING_SIGNED_URL" };
    }

    return {
      ok: true,
      signedUrl: `${cfg.url}/storage/v1${data.signedURL}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "STORAGE_SIGN_ERROR",
    };
  }
}