"use client";

import { useState } from "react";
import styles from "./loading-preview.module.css";

export function LoadingPreview() {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <main className={styles.screen} aria-label="CineBox loading screen preview">
      <div className={styles.loader}>
        <button
          key={replayKey}
          type="button"
          className={styles.mark}
          onClick={() => setReplayKey((value) => value + 1)}
          aria-label="Replay loading animation"
        >
          <svg viewBox="0 0 40 40" focusable="false" aria-hidden="true">
            <rect className={styles.tile} x="0" y="0" width="40" height="40" rx="11.5" />
            <g transform="translate(20 20) scale(1.25) translate(-20 -20)">
              <path
                className={styles.frame}
                d="M27.94 13.84 A9.2 9.2 0 1 0 27.94 26.16"
              />
              <rect className={styles.sprocket} x="10.8" y="17.7" width="2.2" height="4.6" rx="1.1" />
              <path className={styles.play} d="M17.5 16.4 25 20 17.5 23.6Z" />
            </g>
          </svg>
        </button>
        <div className={styles.word}>CineBox</div>
        <div className={styles.rule} aria-hidden="true" />
      </div>
    </main>
  );
}
