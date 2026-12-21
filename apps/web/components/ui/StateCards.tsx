import React from "react";

interface StateCardProps {
  title: string;
  description?: string;
  tone?: "neutral" | "loading" | "error" | "warning" | "info";
  actions?: React.ReactNode;
}

export function StateCard({
  title,
  description,
  tone = "neutral",
  actions,
}: StateCardProps) {
  const toneClass = tone === "neutral" ? "" : `is-${tone}`;
  const role = tone === "error" ? "alert" : "status";

  return (
    <div className={`sd-state-card ${toneClass}`} role={role} aria-live="polite">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {actions && <div className="sd-state-actions">{actions}</div>}
    </div>
  );
}

export function LoadingState({
  title = "Loading…",
  description,
}: {
  title?: string;
  description?: string;
}) {
  return <StateCard tone="loading" title={title} description={description} />;
}

export function ApiErrorState({
  title = "Unable to connect right now",
  description,
  isOffline = false,
  onRetry,
}: {
  title?: string;
  description?: string;
  isOffline?: boolean;
  onRetry?: () => void;
}) {
  return (
    <StateCard
      tone={isOffline ? "warning" : "error"}
      title={isOffline ? "Server unreachable" : title}
      description={
        description ||
        (isOffline
          ? "The SahiDukkaan API (localhost:4000) appears offline. Please start the API and retry."
          : "Something went wrong while fetching data.")
      }
      actions={
        onRetry ? (
          <button type="button" className="sd-btn sd-btn-forest sd-btn-sm" onClick={onRetry}>
            Try Again
          </button>
        ) : undefined
      }
    />
  );
}

export function EmptyState({
  title = "Nothing found",
  description,
  actions,
}: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return <StateCard tone="neutral" title={title} description={description} actions={actions} />;
}
