import type { ReactNode } from "react";
import { FilmIcon, InfoIcon, RetryIcon } from "./icons";

interface ErrorStateProps {
  title?: string;
  message: string;
  action?: ReactNode;
  compact?: boolean;
}

export function ErrorState({
  title = "We hit a projection snag.",
  message,
  action,
  compact = false,
}: ErrorStateProps) {
  return (
    <div className={`state-panel state-panel-error${compact ? " is-compact" : ""}`} role="alert">
      <span className="state-icon" aria-hidden="true">
        <InfoIcon size={24} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{message}</p>
        {action ? <div className="state-action">{action}</div> : null}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  message: string;
  action?: ReactNode;
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="state-panel">
      <span className="state-icon" aria-hidden="true">
        <FilmIcon size={24} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{message}</p>
        {action ? <div className="state-action">{action}</div> : null}
      </div>
    </div>
  );
}

export function RetryButton({ onClick, label = "Try again" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="btn btn-outline" onClick={onClick}>
      <RetryIcon size={18} />
      {label}
    </button>
  );
}
