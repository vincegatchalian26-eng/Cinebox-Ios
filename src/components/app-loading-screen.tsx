"use client";

import { useEffect, useRef, useState } from "react";

type Phase = "shown" | "leaving" | "gone";

const MIN_VISIBLE_MS = 900;
const REDUCED_VISIBLE_MS = 200;
const LEAVE_MS = 340;
const HARD_STOP_MS = 4500;

export function AppLoadingScreen() {
  const [phase, setPhase] = useState<Phase>("shown");
  const phaseRef = useRef<Phase>("shown");

  useEffect(() => {
    if (window.location.pathname === "/loading-preview") {
      phaseRef.current = "gone";
      setPhase("gone");
      return;
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minVisible = reduce ? REDUCED_VISIBLE_MS : MIN_VISIBLE_MS;
    const started = performance.now();
    const timers: number[] = [];
    let dismissed = false;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      const wait = Math.max(0, minVisible - (performance.now() - started));
      timers.push(
        window.setTimeout(() => {
          phaseRef.current = "leaving";
          setPhase("leaving");
          document.body.style.overflow = previousOverflow;
          timers.push(
            window.setTimeout(() => {
              phaseRef.current = "gone";
              setPhase("gone");
            }, reduce ? 0 : LEAVE_MS),
          );
        }, wait),
      );
    };

    if (document.readyState === "complete") dismiss();
    else window.addEventListener("load", dismiss, { once: true });

    timers.push(
      window.setTimeout(() => {
        if (!dismissed) dismiss();
      }, HARD_STOP_MS),
    );

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("load", dismiss);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className={`app-loading${phase === "leaving" ? " is-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading CineBox"
    >
      <div className="app-loading-inner">
        <span className="app-loading-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" focusable="false">
            <rect className="app-loading-tile" x="0" y="0" width="40" height="40" rx="11.5" />
            <g transform="translate(20 20) scale(1.25) translate(-20 -20)">
              <path
                className="app-loading-frame"
                d="M27.94 13.84 A9.2 9.2 0 1 0 27.94 26.16"
              />
              <rect className="app-loading-sprocket" x="10.8" y="17.7" width="2.2" height="4.6" rx="1.1" />
              <path className="app-loading-play" d="M17.5 16.4 25 20 17.5 23.6Z" />
            </g>
          </svg>
        </span>
        <span className="app-loading-word">CineBox</span>
        <span className="app-loading-rule" aria-hidden="true" />
      </div>
    </div>
  );
}
