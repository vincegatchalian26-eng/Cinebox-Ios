"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BrandMark } from "./brand";
import { CloseIcon, DownloadIcon } from "./icons";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallState {
  prompt: BeforeInstallPromptEvent | null;
  installed: boolean;
}

let installState: InstallState = { prompt: null, installed: false };
let watcherStarted = false;
const listeners = new Set<() => void>();

function emitInstallChange() {
  listeners.forEach((listener) => listener());
}

function updateInstallState(patch: Partial<InstallState>) {
  installState = { ...installState, ...patch };
  emitInstallChange();
}

function startInstallWatcher() {
  if (watcherStarted || typeof window === "undefined") return;
  watcherStarted = true;

  const standaloneQuery = window.matchMedia("(display-mode: standalone)");
  const syncInstalled = () => {
    const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    if (installState.installed !== (standaloneQuery.matches || iosStandalone)) {
      updateInstallState({ installed: standaloneQuery.matches || iosStandalone });
    }
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    updateInstallState({ prompt: event as BeforeInstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => {
    updateInstallState({ installed: true, prompt: null });
  });
  standaloneQuery.addEventListener?.("change", syncInstalled);
  syncInstalled();
}

function useInstallState() {
  const [state, setState] = useState<InstallState>(installState);

  useEffect(() => {
    startInstallWatcher();
    const sync = () => setState(installState);
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return state;
}

function InstallSheet({ onClose }: { onClose: () => void }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = sheetRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="install-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        className="install-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-sheet-title"
        aria-describedby="install-sheet-copy"
      >
        <button
          ref={closeRef}
          type="button"
          className="icon-button install-close"
          aria-label="Close install instructions"
          onClick={onClose}
        >
          <CloseIcon size={20} />
        </button>
        <div className="install-sheet-brand">
          <BrandMark />
          <span>CineBox app</span>
        </div>
        <h2 id="install-sheet-title">Install CineBox</h2>
        <p id="install-sheet-copy">
          Keep the gallery one tap away with a full-screen, app-style CineBox on your device.
        </p>
        <ol className="install-steps">
          <li>
            <span>01</span>
            <p>Open your browser menu.</p>
          </li>
          <li>
            <span>02</span>
            <p>
              Choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>.
            </p>
          </li>
          <li>
            <span>03</span>
            <p>Launch CineBox from your home screen.</p>
          </li>
        </ol>
        <button type="button" className="btn btn-accent install-done" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

export function InstallAppButton({ variant }: { variant: "header" | "menu" }) {
  const state = useInstallState();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (state.installed) return null;

  const handleInstall = async () => {
    if (!state.prompt) {
      setSheetOpen(true);
      return;
    }
    try {
      await state.prompt.prompt();
      const choice = await state.prompt.userChoice;
      updateInstallState({
        prompt: null,
        ...(choice.outcome === "accepted" ? { installed: true } : {}),
      });
    } catch {
      updateInstallState({ prompt: null });
      setSheetOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        className={variant === "header" ? "install-cta" : "install-menu-button"}
        aria-label="Install CineBox app"
        aria-haspopup="dialog"
        onClick={handleInstall}
      >
        <DownloadIcon size={17} />
        <span>{variant === "menu" ? "Install CineBox app" : "Install app"}</span>
      </button>
      {sheetOpen ? createPortal(<InstallSheet onClose={() => setSheetOpen(false)} />, document.body) : null}
    </>
  );
}

export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    };
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
