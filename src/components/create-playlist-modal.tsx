"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { OrganizeMode, PlaylistAnalysis } from "@/lib/analysis/types";
import type { ApiErrorBody, OrganizeResponse, PlaylistSummaryDto } from "@/lib/api-types";
import { Icon } from "./icons";
import { Cover } from "./cover";

const ORG_OPTS: { key: OrganizeMode; icon: string; name: string; desc: string }[] = [
  { key: "remove-duplicates", icon: "copy", name: "Remove duplicates", desc: "Strip repeats, keep original order otherwise." },
  { key: "sort-energy-asc", icon: "energy", name: "Sort by energy — low → high", desc: "A building arc that ramps up." },
  { key: "sort-energy-desc", icon: "energy", name: "Sort by energy — high → low", desc: "Start hot, wind down gently." },
  { key: "sort-tempo-asc", icon: "tempo", name: "Sort by tempo — slow → fast", desc: "Group similar BPM, accelerating." },
  { key: "sort-tempo-desc", icon: "tempo", name: "Sort by tempo — fast → slow", desc: "Group similar BPM, decelerating." },
  { key: "remove-outliers", icon: "filter", name: "Remove outliers", desc: "Drop tracks far from the playlist's sonic center." },
];

type Phase = "idle" | "working" | "success" | "error";

export function CreatePlaylistModal({
  playlist,
  analysis,
  initialMode,
  onClose,
}: {
  playlist: PlaylistSummaryDto;
  analysis: PlaylistAnalysis;
  initialMode?: OrganizeMode;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<OrganizeMode>(initialMode ?? "remove-duplicates");
  const [name, setName] = useState(`${playlist.name} — Organized by PlaylistIQ`.slice(0, 100));
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrganizeResponse | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);

  const featuresAvailable = analysis.audioProfile.available;

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase !== "working") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input,a[href],[tabindex]:not([tabindex="-1"])'
        );
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [phase, onClose]);

  const preview = useMemo(() => {
    const orig = analysis.totalTracks;
    let removed = 0;
    let removedLabel = "";
    if (mode === "remove-duplicates") {
      removed = analysis.duplicateCount;
      removedLabel = "Duplicates removed";
    } else if (mode === "remove-outliers") {
      removed = analysis.outliers.length;
      removedLabel = "Outliers removed";
    }
    return { orig, removed, removedLabel, next: orig - removed };
  }, [analysis, mode]);

  const confirm = async () => {
    setPhase("working");
    setError(null);
    try {
      const res = await fetch(`/api/playlists/${playlist.id}/organize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, name: name.trim() || undefined }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
        throw new Error(body?.error ?? `Spotify request failed (${res.status})`);
      }
      setResult((await res.json()) as OrganizeResponse);
      setPhase("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong creating the playlist.");
      setPhase("error");
    }
  };

  const disabledReason = (key: OrganizeMode): string | null => {
    if (key === "remove-duplicates" && analysis.duplicateCount === 0) return "none found";
    if (key === "remove-outliers" && analysis.outliers.length === 0) return "none found";
    if ((key.startsWith("sort-energy") || key.startsWith("sort-tempo")) && !featuresAvailable)
      return "no audio data";
    return null;
  };

  return (
    <div
      className="scrim"
      onMouseDown={(e) => e.target === e.currentTarget && phase !== "working" && onClose()}
    >
      <div className="modal card glass" ref={ref} role="dialog" aria-modal="true" aria-labelledby="cm-title">
        <div className="modal-head">
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>
              {phase === "success" ? "Done" : "New organized playlist"}
            </div>
            <h2 id="cm-title" style={{ fontSize: 20 }}>
              {phase === "success" ? "Playlist created" : "Create a cleaner version"}
            </h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" disabled={phase === "working"}>
            <Icon name="close" size={17} />
          </button>
        </div>

        {phase === "success" && result ? (
          <div className="modal-body">
            <div style={{ display: "flex", gap: 14, alignItems: "center", padding: "6px 0" }}>
              <Cover src={playlist.imageUrl} alt="" size={66} radius={8} />
              <div style={{ minWidth: 0 }}>
                <div className="org-name" style={{ fontSize: 16 }}>{result.name}</div>
                <div className="org-desc">{result.trackCount} tracks · saved to your Spotify</div>
              </div>
            </div>
            <div
              className="preview-box"
              style={{ borderColor: "rgba(52,211,153,0.25)", background: "rgba(52,211,153,0.06)" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, color: "var(--ok)", fontSize: 13, fontWeight: 600 }}>
                <Icon name="check" size={16} /> Your original “{playlist.name}” was left untouched.
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {result.spotifyUrl && (
                <a className="btn btn-spotify" style={{ flex: 1 }} href={result.spotifyUrl} target="_blank" rel="noreferrer">
                  <Icon name="spotify" size={18} /> Open in Spotify <Icon name="external" size={14} />
                </a>
              )}
              <button className="btn btn-ghost" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Organization method</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {ORG_OPTS.map((o, i) => {
                  const reason = disabledReason(o.key);
                  return (
                    <button
                      key={o.key}
                      ref={i === 0 ? firstRef : null}
                      className="org-opt"
                      aria-pressed={mode === o.key}
                      disabled={Boolean(reason)}
                      onClick={() => setMode(o.key)}
                      style={reason ? { opacity: 0.5, cursor: "not-allowed" } : {}}
                    >
                      <span className="org-radio" />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <Icon name={o.icon} size={15} style={{ color: "var(--violet-bright)" }} />
                          <span className="org-name">{o.name}</span>
                          {reason && <span className="vis-badge">{reason}</span>}
                        </span>
                        <span className="org-desc" style={{ display: "block" }}>{o.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Preview</div>
              <div className="preview-box">
                <div className="preview-row">
                  <span className="pr-label">Original tracks</span>
                  <span className="pr-val num">{preview.orig}</span>
                </div>
                {preview.removed > 0 && (
                  <div className="preview-row">
                    <span className="pr-label">{preview.removedLabel}</span>
                    <span className="pr-val minus num">−{preview.removed}</span>
                  </div>
                )}
                <div className="preview-row">
                  <span className="pr-label">New playlist</span>
                  <span className="pr-val num">
                    {preview.next} tracks{mode.startsWith("sort-") ? ", re-ordered" : ""}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Playlist name</div>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="New playlist name"
                maxLength={100}
              />
            </div>

            {phase === "error" && error && (
              <div
                className="preview-box"
                role="alert"
                style={{ borderColor: "rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.06)" }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: 9, color: "var(--err)", fontSize: 13 }}>
                  <Icon name="alert" size={16} style={{ flex: "none", marginTop: 1 }} /> {error}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <button
                className="btn btn-primary btn-block"
                onClick={confirm}
                disabled={phase === "working" || !name.trim()}
              >
                {phase === "working" ? (
                  <>
                    <span className="spinner" /> Creating…
                  </>
                ) : (
                  <>
                    <Icon name="check" size={16} /> Create new playlist
                  </>
                )}
              </button>
              <button className="btn btn-ghost" onClick={onClose} disabled={phase === "working"}>
                Cancel
              </button>
            </div>
            <p style={{ fontSize: 11.5, color: "var(--t-faint)", textAlign: "center", margin: 0 }}>
              This creates a brand-new playlist. Your original is never changed.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
