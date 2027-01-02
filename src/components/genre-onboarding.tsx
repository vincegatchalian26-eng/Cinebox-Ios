"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  MIN_SHELF_GENRES,
  SHELF_GENRES,
  genreArtwork,
  type ShelfGenre,
} from "@/lib/genres";
import { imageUrl } from "@/lib/media";
import { OPEN_SHELVES_EVENT, getShelfState, saveShelfGenres, saveShelfProfile, shelfReady } from "@/lib/profile";
import type { TitleSummary } from "@/lib/types";
import { BrandMark } from "./brand";
import { CheckIcon, CloseIcon } from "./icons";
import { PosterImage } from "./poster-image";

type Step = "signin" | "genres";
type SignInMode = "signin" | "signup";

interface GenreOnboardingProps {
  catalogue: TitleSummary[] | null;
  onChanged: () => void;
}

function displayNameFromEmail(email: string) {
  const local = email.split("@")[0] || "Viewer";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .slice(0, 60) || "Viewer";
}

function validateSignIn(mode: SignInMode, name: string, email: string, password: string) {
  const cleanEmail = email.trim();
  if (mode === "signup" && name.trim().length < 2) return "Enter the name you want CineBox to use.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return "Enter a valid email address, such as you@example.com.";
  if (mode === "signup" && password.length < 8) return "Choose a password with at least 8 characters.";
  if (mode === "signin" && password.length < 6) return "Your password needs at least 6 characters.";
  return null;
}

export function GenreOnboarding({ catalogue, onChanged }: GenreOnboardingProps) {
  const [step, setStep] = useState<Step | null>(null);
  const [openedForEdit, setOpenedForEdit] = useState(false);
  const [mode, setMode] = useState<SignInMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const errorId = useId();
  const noticeId = useId();
  const emailId = useId();
  const passwordId = useId();
  const nameId = useId();

  useEffect(() => {
    const state = getShelfState();
    setSelected(state.genres);
    if (!shelfReady(state)) {
      setOpenedForEdit(false);
      setStep(state.onboarded && state.genres.length > 0 ? "genres" : "signin");
    }

    const open = () => {
      const latest = getShelfState();
      setSelected(latest.genres);
      setOpenedForEdit(true);
      setFormError(null);
      setNotice("");
      setStep("genres");
    };
    window.addEventListener(OPEN_SHELVES_EVENT, open);
    return () => window.removeEventListener(OPEN_SHELVES_EVENT, open);
  }, []);

  useEffect(() => {
    if (!step) return;
    const root = document.documentElement;
    root.classList.add("shelf-gate-open");
    const background = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".skip-link, .site-header, .site-footer, .app-tabbar, .app-tabbar-spacer, .shelf-home-main",
      ),
    );
    const previousAria = background.map((element) => element.getAttribute("aria-hidden"));
    for (const element of background) {
      element.setAttribute("inert", "");
      element.setAttribute("aria-hidden", "true");
    }
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (step === "signin") {
        const first = panel.querySelector<HTMLInputElement>(".shelf-signin-form input");
        if (first) {
          first.focus();
          return;
        }
      }
      panel.focus();
    }, 60);
    return () => {
      window.clearTimeout(focusTimer);
      root.classList.remove("shelf-gate-open");
      background.forEach((element, index) => {
        element.removeAttribute("inert");
        if (previousAria[index] === null) element.removeAttribute("aria-hidden");
        else element.setAttribute("aria-hidden", previousAria[index] as string);
      });
    };
  }, [step]);

  const closePicker = () => {
    setStep(null);
    setOpenedForEdit(false);
    setFormError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && openedForEdit) {
      event.preventDefault();
      closePicker();
      return;
    }
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleSignIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = validateSignIn(mode, name, email, password);
    if (problem) {
      setFormError(problem);
      setNotice("");
      return;
    }
    const cleanEmail = email.trim();
    const cleanName = mode === "signup" ? name.trim() : displayNameFromEmail(cleanEmail);
    saveShelfProfile({ name: cleanName, email: cleanEmail });
    setPassword("");
    setFormError(null);
    setNotice(`Signed in as ${cleanName} on this device. Now pick your shelves.`);
    setOpenedForEdit(false);
    setStep("genres");
  };

  const skipSignIn = () => {
    setPassword("");
    setFormError(null);
    setNotice("Browsing as a guest on this device. Pick your shelves to continue.");
    setOpenedForEdit(false);
    setStep("genres");
  };

  const switchMode = () => {
    setMode((value) => (value === "signin" ? "signup" : "signin"));
    setFormError(null);
    setNotice("");
  };

  const toggleGenre = (genre: ShelfGenre) => {
    setSelected((current) => {
      if (current.includes(genre.id)) return current.filter((id) => id !== genre.id);
      return [...current, genre.id];
    });
  };

  const lastGenreActionRef = useRef<{ id: string; at: number } | null>(null);
  const selectGenreOnce = (genre: ShelfGenre) => {
    const now = Date.now();
    const last = lastGenreActionRef.current;
    if (last && last.id === genre.id && now - last.at < 300) return;
    lastGenreActionRef.current = { id: genre.id, at: now };
    toggleGenre(genre);
  };

  const canSave = selected.length >= MIN_SHELF_GENRES;
  const remaining = Math.max(0, MIN_SHELF_GENRES - selected.length);

  const saveGenres = () => {
    if (!canSave) return;
    saveShelfGenres(selected);
    onChanged();
    closePicker();
  };

  if (!step) return null;

  const showcase = catalogue
    ? SHELF_GENRES.map((genre) => genreArtwork(catalogue, genre, 1)[0]).filter(
        (item, index, list): item is TitleSummary => Boolean(item) && list.findIndex((other) => other?.id === item?.id) === index,
      ).slice(0, 3)
    : [];

  return (
    <div className="shelf-gate" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="shelf-gate-panel" ref={panelRef} tabIndex={-1} onKeyDown={handleKeyDown}>
        <header className="shelf-gate-bar">
          <span className="shelf-gate-brand">
            <BrandMark />
            <span className="brand-word">CineBox</span>
          </span>
          {openedForEdit ? (
            <button type="button" className="shelf-gate-close" onClick={closePicker} aria-label="Close shelf picker">
              <CloseIcon size={20} />
            </button>
          ) : (
            <span className="shelf-gate-step">{step === "signin" ? "Step 1 of 2" : "Step 2 of 2"}</span>
          )}
        </header>

        {step === "signin" ? (
          <div className="shelf-signin">
            <aside className="shelf-signin-aside">
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                CineBox
              </p>
              <p className="shelf-signin-promo">
                Sign in once. Open to <span>your shelves.</span>
              </p>
              <p className="shelf-signin-aside-copy">
                Three quick taps tell CineBox what you actually watch, so the poster wall feels like yours from the
                first frame.
              </p>
              {showcase.length > 0 ? (
                <div className="shelf-signin-art" aria-hidden="true">
                  {showcase.map((item, index) => (
                    <span className="shelf-signin-art-card" key={`${item.mediaType}-${item.id}`}>
                      <PosterImage src={imageUrl(item.poster, "w342")} alt="" loading={index === 0 ? "eager" : "lazy"} />
                    </span>
                  ))}
                </div>
              ) : (
                <div className="shelf-signin-art is-loading" aria-hidden="true">
                  <span className="shelf-signin-art-skeleton" />
                  <span className="shelf-signin-art-skeleton" />
                  <span className="shelf-signin-art-skeleton" />
                </div>
              )}
              <ul className="shelf-signin-points">
                <li>Poster shelves built from your genre picks</li>
                <li>Your list and progress stay on this device</li>
                <li>Change genres any time from the home header</li>
              </ul>
            </aside>

            <div className="shelf-signin-main">
              <div className="shelf-signin-heading">
                <p className="eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  {mode === "signin" ? "Welcome back" : "New to CineBox"}
                </p>
                <h1 id={titleId}>{mode === "signin" ? "Welcome back." : "Make it yours."}</h1>
                <p>
                  {mode === "signin"
                    ? "Sign in once, pick your shelves, and CineBox opens on poster shelves built from what you watch."
                    : "Create a local CineBox profile, pick your shelves, and open straight onto your poster wall."}
                </p>
              </div>

              <form className="shelf-signin-form" onSubmit={handleSignIn} noValidate>
                {mode === "signup" ? (
                  <div className="shelf-field">
                    <label htmlFor={nameId}>Your name</label>
                    <input
                      id={nameId}
                      name="name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      aria-invalid={formError && name.trim().length < 2 ? true : undefined}
                    />
                  </div>
                ) : null}

                <div className="shelf-field">
                  <label htmlFor={emailId}>Email address</label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    aria-invalid={formError ? true : undefined}
                    aria-describedby={formError ? errorId : undefined}
                  />
                </div>

                <div className="shelf-field">
                  <label htmlFor={passwordId}>Password</label>
                  <input
                    id={passwordId}
                    name="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    aria-invalid={formError ? true : undefined}
                    aria-describedby={formError ? errorId : undefined}
                  />
                </div>

                {formError ? (
                  <p id={errorId} className="shelf-form-message is-error" role="alert">
                    {formError}
                  </p>
                ) : notice ? (
                  <p id={noticeId} className="shelf-form-message" role="status" aria-live="polite">
                    {notice}
                  </p>
                ) : null}

                <button type="submit" className="btn btn-accent shelf-submit">
                  {mode === "signin" ? "Sign in" : "Create account"}
                </button>
              </form>

              <p className="shelf-mode-switch">
                {mode === "signin" ? "New to CineBox?" : "Already have a profile?"}{" "}
                <button type="button" onClick={switchMode}>
                  {mode === "signin" ? "Create account" : "Sign in instead"}
                </button>
              </p>

              <div className="shelf-divider" aria-hidden="true">
                <span>or</span>
              </div>

              <button type="button" className="shelf-skip-link" onClick={skipSignIn}>
                Skip for now
              </button>

              <p className="shelf-privacy-note">
                Web sign-in keeps your profile, shelves and list on this device only. Your password is never stored, and
                CineBox does not collect, track, sell or share your data.
              </p>
            </div>
          </div>
        ) : (
          <div className="shelf-picker">
            <div className="shelf-picker-head">
              {openedForEdit ? (
                <p className="shelf-picker-back">
                  <button type="button" onClick={closePicker}>
                    Back to your shelves
                  </button>
                </p>
              ) : null}
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                CineBox
              </p>
              <h1 id={titleId}>Pick your shelves.</h1>
              <p className="shelf-picker-lede">
                Tap 3 genres you actually watch. Home opens to poster shelves built from those picks, in the order you
                choose them.
              </p>
              {notice ? (
                <p id={noticeId} className="shelf-form-message shelf-picker-notice" role="status" aria-live="polite">
                  {notice}
                </p>
              ) : null}
            </div>

            {catalogue === null ? (
              <div className="shelf-tiles" aria-busy="true" aria-label="Loading genre artwork">
                {SHELF_GENRES.map((genre) => (
                  <div className="genre-tile genre-tile-skeleton" key={genre.id} aria-hidden="true">
                    <span className="skeleton genre-tile-skeleton-art" />
                    <span className="genre-tile-label">{genre.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="shelf-tiles" role="group" aria-label="Choose at least three genres">
                {SHELF_GENRES.map((genre) => {
                  const active = selected.includes(genre.id);
                  const artwork = genreArtwork(catalogue, genre, 2);
                  return (
                    <button
                      key={genre.id}
                      type="button"
                      className={`genre-tile${active ? " is-selected" : ""}`}
                      aria-label={genre.name}
                      aria-pressed={active}
                      onPointerDown={(event) => {
                        if (event.pointerType !== "touch" && event.button === 0) selectGenreOnce(genre);
                      }}
                      onMouseDown={(event) => {
                        if (event.button === 0) selectGenreOnce(genre);
                      }}
                      onPointerUp={(event) => {
                        if (event.pointerType !== "mouse") selectGenreOnce(genre);
                      }}
                      onClick={() => selectGenreOnce(genre)}
                    >
                      <span className="genre-tile-art" aria-hidden="true">
                        {artwork.length > 0 ? (
                          artwork.map((item) => (
                            <span className="genre-tile-panel" key={`${item.mediaType}-${item.id}`}>
                              <PosterImage src={imageUrl(item.poster, "w342")} alt="" />
                            </span>
                          ))
                        ) : (
                          <span className="genre-tile-fallback" data-genre={genre.id} />
                        )}
                        <span className="genre-tile-shade" />
                      </span>
                      <span className="genre-tile-label">{genre.name}</span>
                      <span className="genre-tile-check" aria-hidden="true">
                        {active ? <CheckIcon size={17} /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="shelf-picker-foot">
              <div className="shelf-picker-status">
                <p className="shelf-picker-count" role="status" aria-live="polite">
                  {selected.length} picked
                </p>
                <p className="shelf-picker-hint">
                  {remaining > 0
                    ? `Pick ${remaining} more ${remaining === 1 ? "genre" : "genres"} to open your shelves.`
                    : "Your shelves are ready. Tap a tile to change the order."}
                </p>
              </div>
              <button type="button" className="btn btn-accent shelf-choose" disabled={!canSave} onClick={saveGenres}>
                Choose genres
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
