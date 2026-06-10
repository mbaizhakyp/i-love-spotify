import type { ReactNode } from "react";
import { Icon } from "./icons";

export function LoadingState({ label }: { label?: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <div
        className="spinner"
        style={{
          width: 28,
          height: 28,
          borderWidth: 3,
          borderTopColor: "var(--violet-bright)",
          borderColor: "rgba(168,85,247,0.25)",
        }}
      />
      <div className="state-msg">{label ?? "Loading…"}</div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  msg,
  action,
}: {
  icon?: string;
  title: string;
  msg: string;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <div className="state-ico">
        <Icon name={icon ?? "music"} size={26} style={{ color: "var(--t-lo)" }} />
      </div>
      <div className="state-title">{title}</div>
      <div className="state-msg">{msg}</div>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  msg,
  onRetry,
}: {
  title?: string;
  msg: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state" role="alert">
      <div
        className="state-ico"
        style={{ background: "rgba(248,113,113,0.1)", borderColor: "rgba(248,113,113,0.25)" }}
      >
        <Icon name="alert" size={26} style={{ color: "var(--err)" }} />
      </div>
      <div className="state-title">{title ?? "Couldn’t reach Spotify"}</div>
      <div className="state-msg">{msg}</div>
      {onRetry && (
        <button className="btn btn-ghost" onClick={onRetry}>
          <Icon name="refresh" size={15} /> Try again
        </button>
      )}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="card pcard" aria-hidden="true">
      <div className="sk" style={{ width: "100%", aspectRatio: 1, borderRadius: 6 }} />
      <div>
        <div className="sk" style={{ height: 13, width: "75%", marginBottom: 8 }} />
        <div className="sk" style={{ height: 10, width: "50%" }} />
      </div>
    </div>
  );
}
