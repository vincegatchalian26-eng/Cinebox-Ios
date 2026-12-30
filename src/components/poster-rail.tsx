"use client";

import { AppLink as Link } from "@/components/app-link";
import { useRef } from "react";
import type { Shelf } from "@/lib/types";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { PosterCard } from "./poster-card";

interface PosterRailProps {
  shelf: Shelf;
  priorityCount?: number;
}

export function PosterRail({ shelf, priorityCount = 0 }: PosterRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByPage = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.82, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <section className="rail-section" id={shelf.id} aria-labelledby={`shelf-title-${shelf.id}`}>
      <div className="container rail-heading">
        <div className="rail-copy">
          <h2 id={`shelf-title-${shelf.id}`}>{shelf.title}</h2>
          <p>{shelf.description}</p>
        </div>
        <div className="rail-tools">
          <Link prefetch={false} href={shelf.href} className="text-link">
            See all
            <ArrowRightIcon size={17} />
          </Link>
          <div className="rail-arrows">
            <button
              type="button"
              className="icon-button"
              aria-label={`Scroll ${shelf.title} left`}
              onClick={() => scrollByPage(-1)}
            >
              <ChevronLeftIcon size={20} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Scroll ${shelf.title} right`}
              onClick={() => scrollByPage(1)}
            >
              <ChevronRightIcon size={20} />
            </button>
          </div>
        </div>
      </div>
      <div className="container rail-viewport">
        <div
          className="poster-rail no-scrollbar"
          ref={scrollerRef}
          role="region"
          aria-label={shelf.title}
          tabIndex={0}
        >
          {shelf.items.map((item, index) => (
            <PosterCard key={`${item.mediaType}-${item.id}`} item={item} priority={index < priorityCount} />
          ))}
        </div>
      </div>
    </section>
  );
}
