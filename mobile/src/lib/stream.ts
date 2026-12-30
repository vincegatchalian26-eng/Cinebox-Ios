import type { StreamCandidate } from './types';

const SERVER_RANK: Record<string, number> = { movienerds: 0, cineruv: 1, vidrift: 2 };

export function qualityScore(quality?: string | null): number {
  if (!quality) return 0;
  const value = quality.toLowerCase();
  if (/2160|4k|uhd/.test(value)) return 2160;
  if (/1440/.test(value)) return 1440;
  if (/1080|fhd/.test(value)) return 1080;
  if (/720|hd/.test(value)) return 720;
  if (/480/.test(value)) return 480;
  if (/360/.test(value)) return 360;
  return 1;
}

export function rankCandidates(candidates: StreamCandidate[]): StreamCandidate[] {
  return candidates
    .map((candidate, index) => ({ candidate, index }))
    .sort(
      (a, b) =>
        qualityScore(b.candidate.quality) - qualityScore(a.candidate.quality) ||
        (SERVER_RANK[a.candidate.server ?? ''] ?? 9) - (SERVER_RANK[b.candidate.server ?? ''] ?? 9) ||
        a.index - b.index,
    )
    .map(({ candidate }) => candidate);
}

export function bestCandidate(candidates: StreamCandidate[]): StreamCandidate | undefined {
  return rankCandidates(candidates)[0];
}
