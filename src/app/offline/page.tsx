import { BrandMark } from "@/components/brand";

export const metadata = {
  title: "Offline — CineBox Gallery",
};

export default function OfflinePage() {
  return (
    <section className="offline-page">
      <div className="container offline-inner">
        <div className="offline-mark">
          <BrandMark />
          <span>CineBox</span>
        </div>
        <p className="offline-kicker">No connection</p>
        <h1>You&apos;re offline.</h1>
        <p className="offline-copy">
          CineBox needs a connection to load fresh posters and start playback. Reconnect, then try again.
        </p>
        <a href="/" className="btn btn-accent btn-large">
          Try again
        </a>
        <p className="offline-note">The app shell is installed. Streaming resumes when you&apos;re back online.</p>
      </div>
    </section>
  );
}
