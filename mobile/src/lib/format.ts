import type { MediaType } from './types';

export function formatRuntime(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatRating(rating?: number | null): string | null {
  return typeof rating === 'number' && rating > 0 ? rating.toFixed(1) : null;
}

export function formatYear(year?: string | number | null): string | null {
  if (year == null || year === '') return null;
  return String(year);
}

export function mediaLabel(mediaType: MediaType): string {
  return mediaType === 'movie' ? 'Film' : 'Series';
}

export function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function formatRemaining(current: number, duration: number): string {
  if (!duration || duration <= 0) return '--:--';
  return `-${formatClock(Math.max(0, duration - current))}`;
}
