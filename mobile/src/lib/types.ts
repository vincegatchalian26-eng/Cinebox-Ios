export type MediaType = 'movie' | 'tv';
export type BrowseKind = 'all' | 'movie' | 'tv' | 'animation';

export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  poster?: string | null;
  backdrop?: string | null;
  overview?: string;
  rating?: number | null;
  year?: string | number | null;
  genres?: (string | number)[];
  language?: string;
}

export interface Shelf {
  id: string;
  title: string;
  href?: string;
  items: TitleSummary[];
}

export interface HomeData {
  hero: {
    featured: TitleSummary;
    supporting: TitleSummary[];
  };
  copy?: Record<string, unknown>;
  shelves: Shelf[];
}

export interface Actor {
  name: string;
  character?: string;
  profile?: string | null;
}

export interface Season {
  number: number;
  name?: string;
  episodeCount?: number;
}

export interface Details {
  id: number;
  mediaType: MediaType;
  title: string;
  year?: string | number | null;
  rating?: number | null;
  certification?: string | null;
  runtimeMinutes?: number | null;
  genres?: string[];
  overview?: string;
  poster?: string | null;
  backdrop?: string | null;
  directors?: string[];
  actors?: Actor[];
  seasons?: Season[];
}

export interface Episode {
  id: number;
  name: string;
}

export interface StreamCandidate {
  server?: string;
  kind?: string;
  quality?: string;
  label?: string;
  url: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  url: string;
  source?: string;
  display?: string;
}

export interface StreamPayload {
  engine?: string;
  candidates: StreamCandidate[];
  subtitles?: SubtitleTrack[];
  error?: string;
}
