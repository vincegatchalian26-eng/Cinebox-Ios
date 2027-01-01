// Watch party: a lightweight synced-playback room.
// Host pushes its playback state; guests poll and follow. Rooms live in
// isolate memory with a 6-hour expiry (a party is a live session, not storage).

interface PartyState {
  mediaType: string;
  id: number;
  season?: number;
  episode?: number;
  positionSeconds: number;
  playing: boolean;
  updatedAt: number;
  hostBeat: number;
}

interface PartyRoom {
  state: PartyState | null;
  created: number;
}

const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const HOST_TIMEOUT_MS = 20 * 1000;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const globalStore = globalThis as unknown as { __cineboxParty?: Map<string, PartyRoom> };
const rooms: Map<string, PartyRoom> = globalStore.__cineboxParty ?? new Map();
globalStore.__cineboxParty = rooms;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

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
  for (const [code, room] of rooms) {
    const stale = now - room.created > ROOM_TTL_MS || (room.state && now - room.state.hostBeat > HOST_TIMEOUT_MS + 60_000);
    if (stale) rooms.delete(code);
  }
}

export async function handleParty(request: Request, params: URLSearchParams): Promise<Response> {
  prune();
  const method = request.method;

  if (method === "POST") {
    let body: {
      action?: string;
      code?: string;
      mediaType?: string;
      id?: number;
      season?: number;
      episode?: number;
      positionSeconds?: number;
      playing?: boolean;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "Invalid party payload." }, 400);
    }
    const action = body.action ?? "beat";

    if (action === "create") {
      let code = newCode();
      while (rooms.has(code)) code = newCode();
      rooms.set(code, { state: null, created: Date.now() });
      return json({ ok: true, code });
    }

    const code = normalizeCode(body.code ?? params.get("code"));
    if (!code) return json({ error: "A 6-character party code is required." }, 400);
    const room = rooms.get(code);
    if (!room) return json({ error: "That watch party has ended. Start a new one." }, 404);

    if (action === "beat") {
      room.state = {
        mediaType: String(body.mediaType ?? "movie"),
        id: Number(body.id ?? 0),
        season: body.season,
        episode: body.episode,
        positionSeconds: Number(body.positionSeconds ?? 0),
        playing: Boolean(body.playing),
        updatedAt: Date.now(),
        hostBeat: Date.now(),
      };
      return json({ ok: true });
    }

    return json({ error: "Unknown party action." }, 400);
  }

  // GET: guests read the host state
  const code = normalizeCode(params.get("code"));
  if (!code) return json({ error: "A 6-character party code is required." }, 400);
  const room = rooms.get(code);
  if (!room || !room.state) return json({ error: "That watch party has not started playback yet." }, 404);
  const stale = Date.now() - room.state.hostBeat > HOST_TIMEOUT_MS;
  return json({
    code,
    ...room.state,
    hostOnline: !stale,
  });
}
