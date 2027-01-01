function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

// Cross-device sync: a short code maps to the user's library snapshot.
// Kept in isolate memory with a 30-day sliding expiry — no KV provisioning needed.
// Codes are 6 chars from an unambiguous alphabet.

interface SyncPayload {
  saved?: unknown;
  progress?: unknown;
  updatedAt: number;
}

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MAX_PAYLOAD = 256 * 1024;

const globalStore = globalThis as unknown as { __cineboxSync?: Map<string, SyncPayload> };
const store: Map<string, SyncPayload> = globalStore.__cineboxSync ?? new Map();
globalStore.__cineboxSync = store;

function normalizeCode(raw: string | null): string | null {
  const code = (raw ?? "").trim().toUpperCase();
  return /^[A-Z2-9]{6}$/.test(code) ? code : null;
}

function newCode(): string {
  let code = "";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  return code;
}

function prune(): void {
  const now = Date.now();
  for (const [code, payload] of store) {
    if (now - payload.updatedAt > TTL_MS) store.delete(code);
  }
}

function sanitizeSaved(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 200).filter((item) => item && typeof item === "object" && "id" in (item as object));
}

function sanitizeProgress(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 30).filter((item) => item && typeof item === "object" && "id" in (item as object));
}

export async function handleSync(request: Request, params: URLSearchParams): Promise<Response> {
  prune();
  const method = request.method;

  if (method === "POST") {
    let body: { code?: string; saved?: unknown; progress?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "Invalid sync payload." }, 400);
    }
    const code = normalizeCode(body.code ?? params.get("code"));
    if (!code) return json({ error: "A 6-character sync code is required." }, 400);
    const payload: SyncPayload = {
      saved: sanitizeSaved(body.saved),
      progress: sanitizeProgress(body.progress),
      updatedAt: Date.now(),
    };
    if (JSON.stringify(payload).length > MAX_PAYLOAD) {
      return json({ error: "Library too large to sync." }, 413);
    }
    store.set(code, payload);
    return json({ ok: true, code, updatedAt: payload.updatedAt });
  }

  // GET: pull
  const code = normalizeCode(params.get("code"));
  if (!code) return json({ error: "A 6-character sync code is required." }, 400);
  const payload = store.get(code);
  if (!payload) return json({ error: "That sync code is not active. Push from your other device first." }, 404);
  return json({ code, saved: payload.saved ?? [], progress: payload.progress ?? [], updatedAt: payload.updatedAt });
}
