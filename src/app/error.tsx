"use client";

import { AppLink as Link } from "@/components/app-link";
import { useEffect } from "react";
import { RetryIcon } from "@/components/icons";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surface the error in the browser console for debugging without sending it anywhere.
    console.error(error);
  }, [error]);

  return (
    <div className="container page-pad app-error">
      <div className="state-panel state-panel-error" role="alert">
        <span className="state-icon" aria-hidden="true">
          !
        </span>
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Projection interrupted
          </p>
          <h1>The gallery hit a snag.</h1>
          <p>Something went wrong while loading this page. Try again, or head back to the posters.</p>
          <div className="state-action">
            <button type="button" className="btn btn-accent" onClick={reset}>
              <RetryIcon size={18} />
              Try again
            </button>
            <Link prefetch={false} href="/" className="btn btn-outline">
              Back to the gallery
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
