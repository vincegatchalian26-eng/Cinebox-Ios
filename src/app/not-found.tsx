import { AppLink as Link } from "@/components/app-link";
import { ArrowRightIcon, FilmIcon } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="container page-pad">
      <div className="state-panel state-panel-error not-found-panel">
        <span className="state-icon" aria-hidden="true">
          <FilmIcon size={26} />
        </span>
        <div>
          <p className="eyebrow">404 · Reel missing</p>
          <h1>This frame is not in the gallery.</h1>
          <p>
            The page may have moved, or the title was never on the wall. Head back to the posters and pick something
            else.
          </p>
          <div className="state-action">
            <Link prefetch={false} href="/" className="btn btn-accent btn-large">
              Back to the gallery
              <ArrowRightIcon size={18} />
            </Link>
            <Link prefetch={false} href="/catalogue" className="btn btn-outline btn-large">
              Browse the catalog
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
