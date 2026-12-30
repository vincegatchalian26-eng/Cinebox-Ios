export function PosterGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="poster-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="poster-card skeleton-card" key={index}>
          <div className="skeleton skeleton-poster" />
          <div className="skeleton skeleton-line skeleton-line-title" />
          <div className="skeleton skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}

export function RailSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="poster-rail skeleton-rail" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton skeleton-poster" />
          <div className="skeleton skeleton-line skeleton-line-title" />
          <div className="skeleton skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="home-skeleton" aria-busy="true" aria-label="Loading the gallery">
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="skeleton skeleton-line skeleton-eyebrow" />
            <div className="skeleton skeleton-line skeleton-hero-title" />
            <div className="skeleton skeleton-line skeleton-hero-title is-short" />
            <div className="skeleton skeleton-line skeleton-copy" />
            <div className="skeleton skeleton-line skeleton-copy is-short" />
            <div className="skeleton-actions">
              <div className="skeleton skeleton-button" />
              <div className="skeleton skeleton-button is-ghost" />
            </div>
          </div>
          <div className="hero-stage-skeleton">
            <div className="skeleton skeleton-poster-main" />
            <div className="skeleton skeleton-poster-small" />
            <div className="skeleton skeleton-poster-small is-low" />
          </div>
        </div>
      </section>
      <div className="container">
        <RailSkeleton />
        <RailSkeleton />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container page-skeleton" aria-busy="true" aria-label="Loading page">
      <div className="skeleton skeleton-line skeleton-eyebrow" />
      <div className="skeleton skeleton-line skeleton-page-title" />
      <div className="skeleton skeleton-line skeleton-copy" />
      <div className="filter-skeleton" aria-hidden="true">
        <div className="skeleton skeleton-chip" />
        <div className="skeleton skeleton-chip" />
        <div className="skeleton skeleton-chip" />
        <div className="skeleton skeleton-chip" />
      </div>
      <PosterGridSkeleton count={10} />
    </div>
  );
}
