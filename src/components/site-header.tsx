"use client";

import { AppLink as Link } from "@/components/app-link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { GENRE_SHELF_EVENT, getShelfState, openShelfPicker, type LocalProfile } from "@/lib/profile";
import { BrandMark } from "./brand";
import { CloseIcon, MenuIcon, SearchIcon } from "./icons";
import { InstallAppButton } from "./install-app";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/catalogue", label: "Catalog" },
  { href: "/movies", label: "Movies" },
  { href: "/tv", label: "TV" },
  { href: "/animation", label: "Animation" },
  { href: "/my-list", label: "My List" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuQuery, setMenuQuery] = useState("");
  const [profile, setProfile] = useState<LocalProfile | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const syncProfile = () => setProfile(getShelfState().profile);
    syncProfile();
    window.addEventListener(GENRE_SHELF_EVENT, syncProfile);
    window.addEventListener("storage", syncProfile);
    return () => {
      window.removeEventListener(GENRE_SHELF_EVENT, syncProfile);
      window.removeEventListener("storage", syncProfile);
    };
  }, []);

  const profileInitial = profile?.name.trim().charAt(0).toUpperCase() || "G";

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const goToSearch = (value: string, closeMenu: boolean) => {
    const clean = value.trim();
    if (!clean) return;
    if (closeMenu) setOpen(false);
    window.location.assign(`/search?q=${encodeURIComponent(clean)}`);
  };

  const handleHeaderSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    goToSearch(query, false);
  };

  const handleMenuSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    goToSearch(menuQuery, true);
  };

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link prefetch={false} href="/" className="brand" aria-label="CineBox gallery home">
          <BrandMark />
          <span className="brand-word">CineBox</span>
        </Link>

        <nav className="desktop-nav" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link prefetch={false}
              key={link.href}
              href={link.href}
              className={`nav-link${isActive(link.href) ? " is-active" : ""}`}
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <form className="header-search" role="search" onSubmit={handleHeaderSubmit}>
          <label className="sr-only" htmlFor="header-search-input">
            Search films and series
          </label>
          <SearchIcon size={17} />
          <input
            id="header-search-input"
            type="search"
            placeholder="Search titles"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
        </form>

        <div className="header-actions">
          <button
            type="button"
            className="profile-chip"
            onClick={openShelfPicker}
            aria-label={
              profile
                ? `Signed in as ${profile.name}. Edit your shelves`
                : "Browsing as guest. Pick your shelves"
            }
            title={profile ? `${profile.name} · Edit your shelves` : "Pick your shelves"}
          >
            <span className="profile-avatar" aria-hidden="true">
              {profileInitial}
            </span>
            <span className="profile-chip-text" aria-hidden="true">
              {profile ? profile.name : "Guest"}
            </span>
          </button>
          <InstallAppButton variant="header" />
          <button
            type="button"
            className="icon-button mobile-only"
            aria-label="Open search"
            onClick={() => setOpen(true)}
          >
            <SearchIcon size={21} />
          </button>
          <button
            type="button"
            className="icon-button menu-trigger"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="mobile-menu">
          <div className="container mobile-menu-inner">
            <form className="menu-search" role="search" onSubmit={handleMenuSubmit}>
              <label className="sr-only" htmlFor="menu-search-input">
                Search films and series
              </label>
              <SearchIcon size={19} />
              <input
                id="menu-search-input"
                type="search"
                placeholder="Search films, series, animation"
                value={menuQuery}
                onChange={(event) => setMenuQuery(event.target.value)}
                autoComplete="off"
                enterKeyHint="search"
                autoFocus
              />
              <button type="submit" className="btn btn-accent btn-small">
                Search
              </button>
            </form>
            <nav className="mobile-nav" aria-label="Mobile">
              {NAV_LINKS.map((link, index) => (
                <Link prefetch={false}
                  key={link.href}
                  href={link.href}
                  className={`mobile-nav-link${isActive(link.href) ? " is-active" : ""}`}
                  data-index={String(index + 1).padStart(2, "0")}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <InstallAppButton variant="menu" />
            <button
              type="button"
              className="mobile-shelf-link"
              onClick={() => {
                setOpen(false);
                openShelfPicker();
              }}
            >
              {profile ? `${profile.name}'s shelves` : "Pick your shelves"}
            </button>
            <p className="mobile-menu-note">Movies, television and animation, arranged like a gallery.</p>
          </div>
        </div>
      ) : null}
    </header>
  );
}
