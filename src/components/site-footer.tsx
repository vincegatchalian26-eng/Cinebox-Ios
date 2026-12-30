import { AppLink as Link } from "@/components/app-link";
import { SITE_COPY } from "@/lib/site-copy";
import { BrandMark } from "./brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand-block">
          <Link prefetch={false} href="/" className="brand brand-footer" aria-label="CineBox gallery home">
            <BrandMark />
            <span className="brand-word">CineBox</span>
          </Link>
          <p>{SITE_COPY.footer}</p>
        </div>
        <div className="footer-links">
          <p className="footer-label">Browse</p>
          <Link prefetch={false} href="/catalogue">Catalog</Link>
          <Link prefetch={false} href="/movies">Movies</Link>
          <Link prefetch={false} href="/tv">TV</Link>
          <Link prefetch={false} href="/animation">Animation</Link>
        </div>
        <div className="footer-links">
          <p className="footer-label">Your shelf</p>
          <Link prefetch={false} href="/my-list">My List</Link>
          <Link prefetch={false} href="/search">Search</Link>
          <Link prefetch={false} href="/#trending">Playing this week</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>CineBox Gallery</span>
      </div>
    </footer>
  );
}
