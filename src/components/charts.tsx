"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./icons";

export const CHART_COLORS = [
  "var(--c-violet)",
  "var(--c-teal)",
  "var(--c-amber)",
  "var(--c-pink)",
  "var(--c-sky)",
  "var(--c-lime)",
  "var(--c-rose)",
  "var(--c-indigo)",
];

/* shared tooltip ------------------------------------------------ */
function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; content: ReactNode } | null>(null);
  const show = (e: React.MouseEvent, content: ReactNode) =>
    setTip({ x: e.clientX, y: e.clientY, content });
  const move = (e: React.MouseEvent) =>
    setTip((t) => (t ? { ...t, x: e.clientX, y: e.clientY } : t));
  const hide = () => setTip(null);
  const node = tip ? (
    <div className="tooltip" style={{ left: tip.x, top: tip.y }}>
      {tip.content}
    </div>
  ) : null;
  return { show, move, hide, node };
}

/* MetricBar — audio profile row ---------------------------------- */
export function MetricBar({
  icon,
  label,
  value,
  pct,
  color,
  desc,
}: {
  icon: string;
  label: string;
  value: string;
  pct: number;
  color: string;
  desc?: string;
}) {
  return (
    <div className="metric">
      <div className="metric-head">
        <span className="metric-name">
          <Icon name={icon} size={14} style={{ color }} /> {label}
        </span>
        <span className="metric-val num">{value}</span>
      </div>
      <div
        className="metric-track"
        role="meter"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className="metric-fill" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} />
      </div>
      {desc && <div className="metric-desc">{desc}</div>}
    </div>
  );
}

/* Vertical bar chart (release years, popularity) ------------------ */
export function BarChart({
  title,
  icon,
  summary,
  data,
  gradient,
  labelEvery = 1,
  tipLabel,
}: {
  title: string;
  icon: string;
  summary: ReactNode;
  data: { label: string; value: number }[];
  gradient: string;
  labelEvery?: number;
  tipLabel: (d: { label: string; value: number }) => string;
}) {
  const tip = useTip();
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="card chart-panel fade-up">
      <div className="chart-head">
        <div>
          <div className="chart-title">{title}</div>
          <div className="chart-summary">{summary}</div>
        </div>
        <Icon name={icon} size={16} style={{ color: "var(--t-faint)" }} />
      </div>
      <div className="bars" onMouseLeave={tip.hide}>
        {data.map((d, i) => (
          <div
            className="bar-col"
            key={d.label}
            onMouseEnter={(e) => tip.show(e, <b>{tipLabel(d)}</b>)}
            onMouseMove={tip.move}
          >
            <div
              className="bar"
              style={{ height: `${(d.value / max) * 100}%`, background: gradient }}
            />
            <span className="bar-x">
              {i % labelEvery === 0 || data.length < 8 ? d.label : ""}
            </span>
          </div>
        ))}
      </div>
      {tip.node}
    </div>
  );
}

/* RankBars — horizontal (top artists / genres) ------------------- */
export function RankBars({
  title,
  icon,
  summary,
  items,
  multicolor,
  accent,
}: {
  title: string;
  icon: string;
  summary: ReactNode;
  items: { name: string; count: number }[];
  multicolor?: boolean;
  accent?: string;
}) {
  const tip = useTip();
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <div className="card chart-panel fade-up">
      <div className="chart-head">
        <div>
          <div className="chart-title">{title}</div>
          <div className="chart-summary">{summary}</div>
        </div>
        <Icon name={icon} size={16} style={{ color: "var(--t-faint)" }} />
      </div>
      {items.length === 0 ? (
        <div className="chart-note">No data available for this playlist.</div>
      ) : (
        <div className="hbars" onMouseLeave={tip.hide}>
          {items.map((it, i) => {
            const c = multicolor ? CHART_COLORS[i % CHART_COLORS.length] : accent;
            return (
              <div
                className="hbar-row"
                key={it.name}
                onMouseEnter={(e) =>
                  tip.show(
                    e,
                    <>
                      <b>{it.name}</b> · {it.count} track{it.count > 1 ? "s" : ""}
                    </>
                  )
                }
                onMouseMove={tip.move}
              >
                <span className="hbar-label" title={it.name}>
                  {it.name}
                </span>
                <div className="hbar-track">
                  <div
                    className="hbar-fill"
                    style={{ width: `${(it.count / max) * 100}%`, background: c }}
                  />
                </div>
                <span className="hbar-val num">{it.count}</span>
              </div>
            );
          })}
        </div>
      )}
      {tip.node}
    </div>
  );
}

/* MoodDonut — energy/mood breakdown ------------------------------ */
export const QUAD_COLORS: Record<string, string> = {
  Euphoric: "var(--c-amber)",
  Chill: "var(--c-teal)",
  Melancholy: "var(--c-indigo)",
  Intense: "var(--c-pink)",
};

export function MoodDonut({
  quadrants,
  total,
}: {
  quadrants: { euphoric: number; chill: number; melancholy: number; intense: number };
  total: number;
}) {
  const tip = useTip();
  const entries: [string, number][] = [
    ["Euphoric", quadrants.euphoric],
    ["Chill", quadrants.chill],
    ["Melancholy", quadrants.melancholy],
    ["Intense", quadrants.intense],
  ];
  const sum = entries.reduce((s, [, n]) => s + n, 0) || 1;
  const dominant = entries.reduce((a, b) => (b[1] > a[1] ? b : a), entries[0]);
  const R = 52;
  const C = 2 * Math.PI * R;
  let acc = 0;

  return (
    <div className="card chart-panel fade-up">
      <div className="chart-head">
        <div>
          <div className="chart-title">Mood &amp; energy mix</div>
          <div className="chart-summary">
            Mostly{" "}
            <b style={{ color: QUAD_COLORS[dominant[0]] }}>{dominant[0].toLowerCase()}</b> —{" "}
            {Math.round((dominant[1] / sum) * 100)}% of tracks.
          </div>
        </div>
        <Icon name="disc" size={16} style={{ color: "var(--t-faint)" }} />
      </div>
      <div className="donut-wrap">
        <svg width="132" height="132" viewBox="0 0 132 132" style={{ flex: "none" }} onMouseLeave={tip.hide}>
          <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="16" />
          {entries.map(([k, n]) => {
            const frac = n / sum;
            const dash = frac * C;
            const seg = (
              <circle
                key={k}
                cx="66"
                cy="66"
                r={R}
                fill="none"
                stroke={QUAD_COLORS[k]}
                strokeWidth="16"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-acc * C}
                transform="rotate(-90 66 66)"
                style={{ cursor: "default" }}
                onMouseEnter={(e) =>
                  tip.show(
                    e,
                    <>
                      <b>{k}</b> · {n} ({Math.round(frac * 100)}%)
                    </>
                  )
                }
                onMouseMove={tip.move}
              />
            );
            acc += frac;
            return seg;
          })}
          <text x="66" y="62" textAnchor="middle" fill="#f4f0fa" fontFamily="var(--font-display)" fontWeight="700" fontSize="26">
            {total}
          </text>
          <text x="66" y="80" textAnchor="middle" fill="#8d7fa1" fontSize="10" letterSpacing="1">
            TRACKS
          </text>
        </svg>
        <div className="legend">
          {entries.map(([k, n]) => (
            <div className="legend-item" key={k}>
              <span className="legend-sw" style={{ background: QUAD_COLORS[k] }} />
              {k}
              <span className="legend-val num">{Math.round((n / sum) * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
      {tip.node}
    </div>
  );
}
