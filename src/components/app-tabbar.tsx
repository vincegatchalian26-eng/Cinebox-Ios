"use client";

import { AppLink as Link } from "@/components/app-link";
import { usePathname } from "next/navigation";
import { BookmarkIcon, FilmIcon, GridIcon, HomeIcon, TvIcon } from "./icons";

const TABS = [
  { href: "/", label: "Home", icon: HomeIcon, match: (path: string) => path === "/" },
  { href: "/catalogue", label: "Catalog", icon: GridIcon, match: (path: string) => path.startsWith("/catalogue") },
  { href: "/movies", label: "Movies", icon: FilmIcon, match: (path: string) => path.startsWith("/movies") },
  { href: "/tv", label: "TV", icon: TvIcon, match: (path: string) => path.startsWith("/tv") },
  { href: "/my-list", label: "My List", icon: BookmarkIcon, match: (path: string) => path.startsWith("/my-list") },
];

export function AppTabBar() {
  const pathname = usePathname();

  if (pathname.startsWith("/watch") || pathname.startsWith("/title")) return null;

  return (
    <>
      <div className="app-tabbar-spacer" aria-hidden="true" />
      <nav className="app-tabbar" aria-label="App navigation">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={false}
              className={`app-tab${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="app-tab-icon" aria-hidden="true">
                <Icon size={21} />
              </span>
              <span className="app-tab-label">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
