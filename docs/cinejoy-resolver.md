# Cinejoy stream resolver (reverse engineered)

Cinejoy (`cinejoy.pk`) resolves streams through `https://api2.wing.st`. Its player does not call a plain JSON endpoint: it seals a JSON request with `crush.wasm` (P-256 ECDH + HKDF + AES-GCM) and decrypts an AES-256-GCM response. `scripts/cinejoy-resolve.mjs` reproduces this outside the browser.

## Sources

The resolver returns only HLS (`"type": "hls"`). No MP4 source was observed for any movie or episode.

| Server | Movie playlist | Series playlist |
| --- | --- | --- |
| `Light` | `https://lightspeed.st/hls/<uuid>/1/master.m3u8` | same pattern, per-episode uuid |
| `Nebula` | `https://nebula.bright67.online/hls/<uuid>/master.m3u8` | same pattern |
| `Solara` | `https://vedge.cursed.st/movie/tt<imdb>/master.m3u8` | `https://vedge.cursed.st/tv/tt<imdb>/<season>/<episode>/master.m3u8` |
| `Polaris` | `https://erebus.cursed.st/playlists/movie/<tmdb>/1080p.m3u8?token=…&storage=1` | `https://erebus.cursed.st/playlists/show/<tmdb>/s<season>e<episode>/1080p.m3u8?token=…&storage=1` |

- Every stream object has `type`, `id` (`"primary"`), `playlist`, `captions` (`[{type, id, url, language}]`, a VTT list; empty on Nebula/Solara). Light also returns `thumbnails` and `chapters` (VTT URLs).
- Polaris URLs are token-signed and expire, so resolve right before playback and do not cache them.
- Polaris can return `status: 404` or `500`, `{"data":{"error":"Not Found"}}` for a title it has no source for (seen for *Avengers: Doomsday*).

## Protocol

1. `GET https://api2.wing.st/servers` lists the servers (`Light`, `Nebula`, `Solara`, `Polaris`).
2. `GET https://api2.wing.st/crush.wasm`; instantiate with `{}`.
   - Exports: `memory`, `alloc(len) -> ptr`, `dealloc(ptr, len)`, `seal_request(plainPtr, plainLen, rndPtr, rndLen, outPtr, outCap) -> outLen`.
   - The site calls `alloc` for the plaintext, 44 random bytes and `outCap = plainLen + 512`, then `seal_request(plainPtr, plainLen, rndPtr, 44, outPtr, outCap)` and `dealloc`s the three buffers.
3. Plaintext request JSON:
   - Movie: `{"path":"/Light/movie","payload":{"tmdb":"1003596","imdb":"tt21357150","year":"2026","title":"Avengers: Doomsday"}}`
   - Series: `{"path":"/Light/series","payload":{"tmdb":"1396","season":"1","episode":"1","imdb":"tt0903747","year":"2008","title":"Breaking Bad"}}`
   - Swap `Light` for `Nebula`, `Solara` or `Polaris`.
4. `seal_request` output layout (308 bytes for the movie example; `bodyLen = plainLen + 95`):
   - `[0..32)` AES-256 key
   - `[32]` key id (`0x02`)
   - `[33..98)` 65-byte uncompressed P-256 client public key
   - `[98..]` request body: `flags(2) | clientPub(65) | nonce(12) | ciphertext(plainLen) | tag(16)`. POST this slice to `https://api2.wing.st/g` with `Content-Type: text/plain;charset=UTF-8`.
5. Response (302 bytes for the movie example):
   - `resp[0..12)` IV, `resp[12..-16)` ciphertext, last 16 bytes GCM tag.
   - AAD = `"lumen-gate-v2"` (13 bytes) + `0x00` + request flags (2 bytes) + client public key (65 bytes) = 81 bytes.
   - Decrypt with AES-256-GCM using the key from step 4. Plaintext: `{"data":{"stream":[…]}, "status":200}`.
6. Auxiliary lookups the site also makes: `https://subs2.wing.st/subtitles?type=<movie|tv>&tmdb=<id>` and `https://subs2.wing.st/votes/<type>/<id>`.

## CLI

```
node scripts/cinejoy-resolve.mjs movie --tmdb 550 --imdb tt0137523 --year 1999 --title "Fight Club"
node scripts/cinejoy-resolve.mjs series --tmdb 1396 --imdb tt0903747 --year 2008 --title "Breaking Bad" --season 1 --episode 1
```

Options: `--servers Light,Nebula,Solara,Polaris`, `--json`. Exit code 0 with per-server lines; errors are printed per server.
