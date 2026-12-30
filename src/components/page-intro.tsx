import type { ReactNode } from "react";

interface PageIntroProps {
  eyebrow: string;
  title: string;
  aside?: ReactNode;
}

export function PageIntro({ eyebrow, title, aside }: PageIntroProps) {
  return (
    <header className="page-intro">
      <div className="container page-intro-inner">
        <div className="page-intro-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
        </div>
        {aside ? <div className="page-intro-aside">{aside}</div> : null}
      </div>
    </header>
  );
}
