import { API_BASE_URL } from './api';

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(value: string): number {
  const parts = value.trim().replace(',', '.').split(':').map(Number);
  if (parts.some((part) => Number.isNaN(part))) return NaN;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0];
}

function cleanCueText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

export function parseVtt(body: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const blocks = body.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((line) => line.trim().length > 0);
    if (!lines.length) continue;
    const timingIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingIndex < 0) continue;
    const [startRaw, endRaw] = lines[timingIndex].split('-->');
    const start = parseTimestamp(startRaw ?? '');
    const end = parseTimestamp((endRaw ?? '').trim().split(/\s+/)[0] ?? '');
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const text = cleanCueText(lines.slice(timingIndex + 1).join('\n'));
    if (!text) continue;
    cues.push({ start, end, text });
  }
  return cues.sort((a, b) => a.start - b.start);
}

export async function loadSubtitleCues(path: string, signal?: AbortSignal): Promise<SubtitleCue[]> {
  const url = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
  const response = await fetch(url, { signal, headers: { Accept: 'text/vtt, text/plain, */*' } });
  if (!response.ok) throw new Error(`Subtitle request failed (${response.status})`);
  return parseVtt(await response.text());
}

export function cueAt(cues: SubtitleCue[], time: number): SubtitleCue | null {
  let low = 0;
  let high = cues.length - 1;
  let match: SubtitleCue | null = null;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const cue = cues[mid];
    if (cue.start <= time) {
      if (time <= cue.end) match = cue;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return match;
}
