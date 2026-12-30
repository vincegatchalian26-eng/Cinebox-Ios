interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span className={`brand-mark${className ? ` ${className}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 40 40" focusable="false">
        <rect className="brand-tile" x="0" y="0" width="40" height="40" rx="11.5" />
        <g transform="translate(20 20) scale(1.25) translate(-20 -20)">
          <path
            className="brand-frame"
            d="M27.94 13.84 A9.2 9.2 0 1 0 27.94 26.16"
            pathLength={1}
          />
          <rect className="brand-sprocket" x="10.8" y="17.7" width="2.2" height="4.6" rx="1.1" />
          <path className="brand-play" d="M17.5 16.4 25 20 17.5 23.6Z" />
        </g>
      </svg>
    </span>
  );
}
