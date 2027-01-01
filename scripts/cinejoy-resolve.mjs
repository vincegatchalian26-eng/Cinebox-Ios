#!/usr/bin/env node
// Reverse-engineered Cinejoy stream resolver.
// Seals a request with api2.wing.st's crush.wasm, POSTs it to /g and decrypts the
// AES-256-GCM response. Returns the site's stream JSON (HLS playlists + captions).
//
// Usage:
//   node scripts/cinejoy-resolve.mjs movie --tmdb 550 --imdb tt0137523 --year 1999 --title "Fight Club" [--servers Light,Nebula,Solara,Polaris]
//   node scripts/cinejoy-resolve.mjs series --tmdb 1396 --imdb tt0903747 --year 2008 --title "Breaking Bad" --season 1 --episode 1

import nodeCrypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const API_ORIGIN = 'https://api2.wing.st';
const DOMAIN = new TextEncoder().encode('lumen-gate-v2');
const WASM_URL = `${API_ORIGIN}/crush.wasm`;
const WASM_CACHE = path.join(os.tmpdir(), 'cinejoy-crush.wasm');

async function loadWasm() {
  if (!fs.existsSync(WASM_CACHE)) {
    const res = await fetch(WASM_URL);
    if (!res.ok) throw new Error(`wasm ${res.status}`);
    fs.writeFileSync(WASM_CACHE, Buffer.from(await res.arrayBuffer()));
  }
  const { instance } = await WebAssembly.instantiate(fs.readFileSync(WASM_CACHE), {});
  return instance.exports;
}

let exportsPromise;
function getExports() {
  exportsPromise ??= loadWasm();
  return exportsPromise;
}

export async function resolve({ path: kind, payload, server = 'Light' }) {
  const ex = await getExports();
  const plaintext = JSON.stringify({ path: `/${server}/${kind}`, payload });
  const pb = new TextEncoder().encode(plaintext);
  const rnd = nodeCrypto.getRandomValues(new Uint8Array(44));
  const outCap = pb.length + 512;
  const plainPtr = ex.alloc(pb.length);
  const rndPtr = ex.alloc(rnd.length);
  const outPtr = ex.alloc(outCap);
  new Uint8Array(ex.memory.buffer).set(pb, plainPtr);
  new Uint8Array(ex.memory.buffer).set(rnd, rndPtr);
  const outLen = ex.seal_request(plainPtr, pb.length, rndPtr, rnd.length, outPtr, outCap);
  const out = Buffer.from(new Uint8Array(ex.memory.buffer).slice(outPtr, outPtr + outLen));
  ex.dealloc(plainPtr, pb.length);
  ex.dealloc(rndPtr, rnd.length);
  ex.dealloc(outPtr, outCap);

  const key = out.subarray(0, 32);
  const keyId = out.subarray(32, 33);
  const clientPub = out.subarray(33, 98);
  const body = out.subarray(98); // 2 flag bytes + clientPub + 12 IV + ciphertext + 16 tag

  const res = await fetch(`${API_ORIGIN}/g`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body,
  });
  if (res.status !== 200) throw new Error(`/g HTTP ${res.status}`);
  const resp = Buffer.from(await res.arrayBuffer());

  const aad = Buffer.concat([DOMAIN, Buffer.from([0]), body.subarray(0, 2), clientPub]);
  const iv = resp.subarray(0, 12);
  const ciphertext = resp.subarray(12, resp.length - 16);
  const tag = resp.subarray(resp.length - 16);
  const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  const json = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  return JSON.parse(json);
}

function parseArgs(argv) {
  const [kind, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith('--')) continue;
    const next = rest[i + 1];
    if (next === undefined || next.startsWith('--')) {
      flags[rest[i].slice(2)] = true;
    } else {
      flags[rest[i].slice(2)] = next;
      i++;
    }
  }
  return { kind, flags };
}

async function main() {
  const { kind, flags } = parseArgs(process.argv.slice(2));
  if (!kind || !['movie', 'series'].includes(kind) || !flags.tmdb) {
    console.error('usage: node scripts/cinejoy-resolve.mjs <movie|series> --tmdb <id> [--imdb <tt>] [--year <y>] [--title <t>] [--season <n> --episode <n>] [--servers Light,Nebula,Solara,Polaris]');
    process.exit(2);
  }
  const payload = { tmdb: String(flags.tmdb) };
  if (kind === 'series') {
    payload.season = String(flags.season ?? '1');
    payload.episode = String(flags.episode ?? '1');
  }
  if (flags.imdb) payload.imdb = flags.imdb;
  if (flags.year) payload.year = flags.year;
  if (flags.title) payload.title = flags.title;
  const servers = (flags.servers || 'Light,Nebula,Solara,Polaris').split(',').map((s) => s.trim()).filter(Boolean);
  const results = [];
  for (const server of servers) {
    try {
      const r = await resolve({ path: kind, payload, server });
      const streams = r?.data?.stream ?? [];
      results.push({ server, status: r.status, streams });
      console.log(`${server} (${r.status}): ${streams.length ? streams.map((s) => `${s.type} ${s.playlist}`).join(' | ') : 'no streams'}`);
    } catch (e) {
      results.push({ server, error: e.message });
      console.log(`${server}: error ${e.message}`);
    }
  }
  if (flags.json) console.log(JSON.stringify(results, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
