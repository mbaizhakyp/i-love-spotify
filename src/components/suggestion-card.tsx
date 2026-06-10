"use client";

import type { OrganizeMode, Suggestion } from "@/lib/analysis/types";
import { Icon } from "./icons";

const SUGG_ICON: Record<string, { icon: string; color: string }> = {
  "remove-duplicates": { icon: "copy", color: "var(--c-amber)" },
  "split-energy": { icon: "energy", color: "var(--c-rose)" },
  "sort-energy": { icon: "energy", color: "var(--c-violet)" },
  "sort-tempo": { icon: "tempo", color: "var(--c-teal)" },
  "remove-outliers": { icon: "filter", color: "var(--c-pink)" },
  "explicit-info": { icon: "explicit", color: "var(--c-rose)" },
  "looks-good": { icon: "check", color: "var(--ok)" },
};

function iconFor(s: Suggestion) {
  if (SUGG_ICON[s.id]) return SUGG_ICON[s.id];
  if (s.id.startsWith("diversify-")) return { icon: "users", color: "var(--c-sky)" };
  return { icon: "spark", color: "var(--c-violet)" };
}

export function SuggestionCard({
  s,
  onApply,
}: {
  s: Suggestion;
  onApply?: (mode: OrganizeMode) => void;
}) {
  const { icon, color } = iconFor(s);
  return (
    <div className="card sugg fade-up">
      <span className="sugg-ico" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>
        <Icon name={icon} size={18} />
      </span>
      <div className="sugg-body">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div className="sugg-title">{s.title}</div>
          <span className={`sev-badge sev-${s.severity}`}>{s.severity}</span>
        </div>
        <div className="sugg-why">
          {s.explanation}
          {s.affectedTrackIndices && s.affectedTrackIndices.length > 0 && (
            <> Affects {s.affectedTrackIndices.length} track{s.affectedTrackIndices.length > 1 ? "s" : ""}.</>
          )}
        </div>
      </div>
      {s.action && onApply && (
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => onApply(s.action!)}
          style={{ flex: "none", alignSelf: "center" }}
        >
          Apply <Icon name="chevRight" size={14} />
        </button>
      )}
    </div>
  );
}
