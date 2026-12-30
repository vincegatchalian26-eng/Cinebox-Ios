"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { TitleSummary } from "@/lib/types";
import { ArrowRightIcon, SearchIcon } from "./icons";
import { PosterCard } from "./poster-card";
import { PosterGridSkeleton } from "./skeletons";
import { EmptyState, ErrorState, RetryButton } from "./states";

const SUGGESTIONS = ["Dune", "Bluey", "Inside Out", "Breaking Bad", "The Odyssey", "Arcane"];

interface SearchResponse {
  results?: TitleSummary[];
  error?: string;
}

export function SearchView({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<TitleSummary[] | null>(null);
  const [loading, setLoading] = useState(Boolean(initialQuery));
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialQuery !== query) {
      setQuery(initialQuery);
      setInput(initialQuery);
    }
    // Only react to a new URL query; typing in the field should not update the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  useEffect(() => {
    if (!query) {
      setResults(null);
      setLoading(false);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const response = await fetch(`/api/cinebox/search?q=${encodeURIComponent(query)}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as SearchResponse;
        if (!active) return;
        if (!response.ok || !Array.isArray(data.results)) {
          throw new Error(data.error || "Search is not answering right now. Try again in a moment.");
        }
        setResults(data.results);
        setLoading(false);
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "Search could not be completed.");
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [query, retryToken]);

  const runSearch = (value: string) => {
    const clean = value.trim();
    if (!clean) {
      inputRef.current?.focus();
      return;
    }
    setInput(clean);
    if (clean === query) {
      setRetryToken((token) => token + 1);
    } else {
      setQuery(clean);
    }
    router.replace(`/search?q=${encodeURIComponent(clean)}`, { scroll: false });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runSearch(input);
  };

  return (
    <section className="container search-body" aria-label="Search the gallery">
      <form className="search-hero-form" role="search" onSubmit={handleSubmit}>
        <SearchIcon size={22} />
        <label className="sr-only" htmlFor="page-search-input">
          Search films, series and animation
        </label>
        <input
          ref={inputRef}
          id="page-search-input"
          type="search"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Try “Dune”, “Bluey” or “Inside Out”"
          autoComplete="off"
          enterKeyHint="search"
        />
        <button type="submit" className="btn btn-accent btn-large">
          Search
        </button>
      </form>

      {!query ? (
        <div className="search-start">
          <p className="eyebrow">Need a starting point?</p>
          <h2>Start with a favourite.</h2>
          <p>Tap a title below or type your own. Search looks across films, series and animation.</p>
          <div className="suggestion-row">
            {SUGGESTIONS.map((suggestion) => (
              <button key={suggestion} type="button" className="suggestion-chip" onClick={() => runSearch(suggestion)}>
                {suggestion}
                <ArrowRightIcon size={15} />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="search-results" aria-busy="true" aria-label={`Searching for ${query}`}>
          <p className="results-meta">Looking for “{query}”…</p>
          <PosterGridSkeleton count={10} />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="search-results">
          <ErrorState
            title="Search lost the signal."
            message={error}
            action={<RetryButton onClick={() => setRetryToken((token) => token + 1)} />}
          />
        </div>
      ) : null}

      {!loading && !error && query && results ? (
        <div className="search-results">
          {results.length > 0 ? (
            <>
              <div className="results-bar">
                <p className="results-meta" role="status">
                  <strong>{results.length}</strong> {results.length === 1 ? "title" : "titles"} for “<strong>{query}</strong>”
                </p>
              </div>
              <div className="poster-grid">
                {results.map((item) => (
                  <PosterCard key={`${item.mediaType}-${item.id}`} item={item} />
                ))}
              </div>
            </>
          ) : (
            <>
              <EmptyState
                title={`No posters for “${query}”.`}
                message="Check the spelling, try a shorter title, or start from one of these favourites."
              />
              <div className="suggestion-row suggestion-row-centered">
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" className="suggestion-chip" onClick={() => runSearch(suggestion)}>
                    {suggestion}
                    <ArrowRightIcon size={15} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
