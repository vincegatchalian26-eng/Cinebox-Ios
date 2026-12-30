import type { Actor } from "@/lib/types";
import { PosterImage } from "./poster-image";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function CastRail({ actors }: { actors: Actor[] }) {
  if (actors.length === 0) return null;

  return (
    <section className="cast-section" aria-labelledby="cast-title">
      <div className="container">
        <div className="cast-heading">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Faces in the frame
          </p>
          <h2 id="cast-title">On screen</h2>
        </div>
        <div className="cast-rail no-scrollbar" role="list" aria-label="Cast">
          {actors.map((actor) => (
            <article className="cast-card" role="listitem" key={`${actor.name}-${actor.character}`}>
              <div className="cast-avatar">
                <PosterImage
                  src={actor.profile}
                  alt={`${actor.name} portrait`}
                  title={initials(actor.name) || actor.name}
                />
              </div>
              <h3>{actor.name}</h3>
              {actor.character ? <p>{actor.character}</p> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
