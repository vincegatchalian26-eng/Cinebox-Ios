export type MediaType = "movie" | "tv";
export type CatalogueKind = "all" | "updated" | "movie" | "tv" | "animation";

export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  poster: string;
  backdrop: string;
  overview: string;
  rating: number;
  year: string;
  genres: number[];
  language: string;
  popularity?: number;
}

export interface GenreOption {
  name: string;
  movieId: number | null;
  tvId: number | null;
}

export interface PersonSummary {
  id: number;
  name: string;
  profile: string;
  knownFor: string;
  department: string;
}

export interface PersonDetails {
  id: number;
  name: string;
  profile: string;
  department: string;
  biography: string;
  knownFor: string[];
  titles: TitleSummary[];
}

export interface Actor {
  name: string;
  character: string;
  profile: string;
}

export interface SeasonRef {
  number: number;
  name: string;
  episodeCount: number;
}

export interface Details {
  id: number;
  mediaType: MediaType;
  title: string;
  year: string;
  rating: number;
  certification: string;
  runtimeMinutes: number | null;
  genres: string[];
  overview: string;
  poster: string;
  backdrop: string;
  directors: string[];
  actors: Actor[];
  seasons: SeasonRef[];
  imdbId: string;
  language: string;
}

export interface Episode {
  id: number;
  name: string;
  overview?: string;
  still?: string;
  airDate?: string;
  runtimeMinutes?: number | null;
}

export interface StreamCandidate {
  server: string;
  kind: string;
  quality: string | null;
  url: string;
  label: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  url: string;
  source?: string;
  display?: string;
}

export interface StreamInfo {
  engine: string;
  candidates: StreamCandidate[];
  subtitles: SubtitleTrack[];
}

export interface Shelf {
  id: string;
  title: string;
  description: string;
  href: string;
  items: TitleSummary[];
}

export interface ProgressEntry {
  mediaType: MediaType;
  id: number;
  title: string;
  poster: string;
  season: number;
  episode: number;
  episodeName: string;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export interface SavedTitle {
  mediaType: MediaType;
  id: number;
  title: string;
  poster: string;
  year: string;
  rating: number;
  addedAt: number;
}
