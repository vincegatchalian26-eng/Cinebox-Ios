import { UPSTREAM_ORIGIN } from "./cinebox";
import { CINEJOY_MEDIA_ORIGINS } from "./cinejoy";

function toLocalMediaUrl(rawUrl: string, baseUrl: string): string {
  try {
    const resolved = new URL(rawUrl, baseUrl);
    if (resolved.protocol !== "https:") return rawUrl;
    if (resolved.origin !== UPSTREAM_ORIGIN && !CINEJOY_MEDIA_ORIGINS.has(resolved.origin)) return rawUrl;
    const path = /m3u8/i.test(resolved.href) ? "/api/cinebox/media.m3u8" : "/api/cinebox/media";
    return `${path}?u=${encodeURIComponent(resolved.toString())}`;
  } catch {
    return rawUrl;
  }
}

export function rewritePlaylist(playlist: string, baseUrl: string): string {
  return playlist
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("#")) {
        return trimmed.replace(/URI="([^"]+)"/g, (_match, uri: string) => `URI="${toLocalMediaUrl(uri, baseUrl)}"`);
      }
      return toLocalMediaUrl(trimmed, baseUrl);
    })
    .join("\n");
}
