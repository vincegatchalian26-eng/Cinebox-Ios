const CINEJOY_API = "https://api2.wing.st";
const CRUSH_WASM_URL = `${CINEJOY_API}/crush.wasm`;
const GATE_URL = `${CINEJOY_API}/g`;
const GATE_DOMAIN = new TextEncoder().encode("lumen-gate-v2");

export const CINEJOY_MEDIA_ORIGINS = new Set([
  "https://lightspeed.st",
  "https://nebula.bright67.online",
  "https://vedge.cursed.st",
  "https://erebus.cursed.st",
]);

export const CINEJOY_SERVERS = ["light", "nebula", "solara", "polaris"] as const;
export type CinejoyServer = (typeof CINEJOY_SERVERS)[number];

const SERVER_PATH: Record<CinejoyServer, string> = {
  light: "Light",
  nebula: "Nebula",
  solara: "Solara",
  polaris: "Polaris",
};

const RANDOM_BYTES = 44;
const OUT_OVERHEAD = 512;
const BODY_OFFSET = 98;

export interface CinejoyCaption {
  type?: string;
  id?: string;
  url?: string;
  language?: string;
}

export interface CinejoyStream {
  server: CinejoyServer;
  playlist: string;
  captions: CinejoyCaption[];
  thumbnails?: string;
  chapters?: string;
}

export interface CinejoyRequest {
  mediaType: "movie" | "tv";
  tmdbId: number;
  imdbId?: string;
  year?: string;
  title?: string;
  season?: string;
  episode?: string;
  timeoutMs?: number;
}

interface CrushExports {
  memory: WebAssembly.Memory;
  alloc(len: number): number;
  dealloc(ptr: number, len: number): void;
  seal_request(inPtr: number, inLen: number, rndPtr: number, rndLen: number, outPtr: number, outCap: number): number;
}

interface RawGateResponse {
  data?: {
    stream?: Array<{
      type?: string;
      playlist?: string;
      captions?: CinejoyCaption[];
      thumbnails?: string;
      chapters?: string;
    }>;
  };
  status?: number;
}

let crushPromise: Promise<CrushExports> | null = null;
let moduleWasm: WebAssembly.Module | null = null;

// Pages/Workers: wasm must be a bundled module import, compiled once at startup.
export function loadCrushFromModule(mod: WebAssembly.Module): void {
  if (!moduleWasm) moduleWasm = mod;
}

async function instantiateModuleWasm(): Promise<CrushExports> {
  if (!moduleWasm) throw new Error("Cinejoy wasm module not bound");
  // Workerd compiles the module import at startup: WebAssembly.instantiate(module)
  // resolves to the instance itself in that build, not { instance }.
  const mod = moduleWasm as unknown as BufferSource;
  const result = (await WebAssembly.instantiate(mod, {})) as unknown as
    | { instance: { exports: unknown } }
    | { exports: unknown };
  if ("instance" in result && result.instance) {
    return result.instance.exports as CrushExports;
  }
  if ("exports" in result && result.exports) {
    return result.exports as CrushExports;
  }
  throw new Error("Cinejoy wasm module produced no exports");
}

async function loadCrush(signal: AbortSignal): Promise<CrushExports> {
  if (!crushPromise) {
    if (moduleWasm) {
      crushPromise = instantiateModuleWasm();
      return crushPromise;
    }
    crushPromise = (async () => {
      const response = await fetch(CRUSH_WASM_URL, { signal });
      if (!response.ok) throw new Error(`Cinejoy wasm answered ${response.status}`);
      const bytes = await response.arrayBuffer();
      // Cloudflare Functions disallow runtime wasm compilation; Node/dev can compile.
      if (typeof (globalThis as { CLOUDFLARE?: unknown }).CLOUDFLARE !== "undefined") {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        throw new Error("wasm-compile-unavailable");
      }
      const { instance } = await WebAssembly.instantiate(bytes, {});
      return instance.exports as unknown as CrushExports;
    })().catch((error) => {
      crushPromise = null;
      throw error;
    });
  }
  return crushPromise;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function sealRequest(exports: CrushExports, plaintext: Uint8Array, random: Uint8Array): Uint8Array {
  const outCap = plaintext.length + OUT_OVERHEAD;
  const plainPtr = exports.alloc(plaintext.length);
  const rndPtr = exports.alloc(random.length);
  const outPtr = exports.alloc(outCap);
  try {
    new Uint8Array(exports.memory.buffer).set(plaintext, plainPtr);
    new Uint8Array(exports.memory.buffer).set(random, rndPtr);
    const outLen = exports.seal_request(plainPtr, plaintext.length, rndPtr, random.length, outPtr, outCap);
    if (outLen <= BODY_OFFSET) throw new Error("Cinejoy seal returned no body");
    return new Uint8Array(exports.memory.buffer).slice(outPtr, outPtr + outLen);
  } finally {
    exports.dealloc(plainPtr, plaintext.length);
    exports.dealloc(rndPtr, random.length);
    exports.dealloc(outPtr, outCap);
  }
}

async function openGate(exports: CrushExports, path: string, payload: Record<string, string>, signal: AbortSignal): Promise<RawGateResponse> {
  const plaintext = new TextEncoder().encode(JSON.stringify({ path, payload }));
  const random = crypto.getRandomValues(new Uint8Array(RANDOM_BYTES));
  const sealed = sealRequest(exports, plaintext, random);
  const body = sealed.slice(BODY_OFFSET);

  const response = await fetch(GATE_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body,
    signal,
  });
  if (response.status !== 200) return { status: response.status };
  const encrypted = new Uint8Array(await response.arrayBuffer());
  if (encrypted.length <= 28) return { status: 502 };

  const keyBytes = new Uint8Array(sealed.subarray(0, 32));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const iv = new Uint8Array(encrypted.subarray(0, 12));
  const ciphertext = new Uint8Array(encrypted.subarray(12));
  const aad = concatBytes(GATE_DOMAIN, new Uint8Array([0]), new Uint8Array(body.subarray(0, 2)), new Uint8Array(sealed.subarray(33, BODY_OFFSET)));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad, tagLength: 128 }, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plain)) as RawGateResponse;
}

function buildPayload(request: CinejoyRequest): Record<string, string> {
  const payload: Record<string, string> = { tmdb: String(request.tmdbId) };
  if (request.mediaType === "tv") {
    payload.season = request.season || "1";
    payload.episode = request.episode || "1";
  }
  if (request.imdbId) payload.imdb = request.imdbId;
  if (request.year) payload.year = request.year;
  if (request.title) payload.title = request.title;
  return payload;
}

async function resolveServer(
  exports: CrushExports,
  server: CinejoyServer,
  request: CinejoyRequest,
  signal: AbortSignal,
): Promise<CinejoyStream[]> {
  const path = `/${SERVER_PATH[server]}/${request.mediaType === "tv" ? "series" : "movie"}`;
  const raw = await openGate(exports, path, buildPayload(request), signal);
  const streams: CinejoyStream[] = [];
  for (const stream of raw.data?.stream || []) {
    if ((stream.type || "").toLowerCase() !== "hls" || !stream.playlist) continue;
    streams.push({
      server,
      playlist: stream.playlist,
      captions: Array.isArray(stream.captions) ? stream.captions : [],
      thumbnails: stream.thumbnails,
      chapters: stream.chapters,
    });
  }
  return streams;
}

export async function resolveCinejoyStreams(request: CinejoyRequest): Promise<CinejoyStream[]> {
  const timeoutMs = request.timeoutMs ?? 7000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const exports = await loadCrush(controller.signal);
    const settled = await Promise.allSettled(
      CINEJOY_SERVERS.map((server) => resolveServer(exports, server, request, controller.signal)),
    );
    const streams: CinejoyStream[] = [];
    settled.forEach((result, index) => {
      if (result.status === "fulfilled") {
        streams.push(...result.value);
      } else {
        console.warn(`Cinejoy ${CINEJOY_SERVERS[index]} lookup skipped`, result.reason);
      }
    });
    return streams;
  } catch (error) {
    console.warn("Cinejoy lookup skipped", error);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
