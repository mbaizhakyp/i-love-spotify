"use client";

import { useMemo, useState } from "react";
import type { AnalyzedTrack } from "@/lib/analysis/types";
import { Icon } from "./icons";

interface Row {
  index: number;
  title: string;
  artist: string;
  album: string;
  albumImage: string | null;
  popularity: number | null;
  tempo: number | null;
  energy: number | null;
  explicit: boolean;
  isDup: boolean;
  isOutlier: boolean;
  spotifyUrl: string | null;
}

type SortKey = "title" | "artist" | "album" | "popularity" | "tempo" | "energy";

const COLS: { key: SortKey; label: string; numeric?: boolean; hideSm?: boolean }[] = [
  { key: "title", label: "Title" },
  { key: "artist", label: "Artist" },
  { key: "album", label: "Album", hideSm: true },
  { key: "popularity", label: "Popularity", numeric: true },
  { key: "tempo", label: "BPM", numeric: true },
  { key: "energy", label: "Energy", numeric: true },
];

export function TrackTable({
  tracks,
  duplicateIndices,
  outlierIndices,
}: {
  tracks: AnalyzedTrack[];
  duplicateIndices: Set<number>;
  outlierIndices: Set<number>;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "popularity", dir: -1 });
  const [q, setQ] = useState("");

  const allRows = useMemo<Row[]>(
    () =>
      tracks.map((t, index) => ({
        index,
        title: t.name,
        artist: t.artists.map((a) => a.name).join(", "),
        album: t.albumName ?? "—",
        albumImage: t.albumImage,
        popularity: t.popularity,
        tempo: t.features ? Math.round(t.features.tempo) : null,
        energy: t.features ? Math.round(t.features.energy * 100) : null,
        explicit: t.explicit,
        isDup: duplicateIndices.has(index),
        isOutlier: outlierIndices.has(index),
        spotifyUrl: t.spotifyUrl,
      })),
    [tracks, duplicateIndices, outlierIndices]
  );

  const rows = useMemo(() => {
    let r = allRows;
    const s = q.trim().toLowerCase();
    if (s) {
      r = r.filter(
        (t) =>
          t.title.toLowerCase().includes(s) ||
          t.artist.toLowerCase().includes(s) ||
          t.album.toLowerCase().includes(s)
      );
    }
    const k = sort.key;
    return [...r].sort((a, b) => {
      const va = a[k];
      const vb = b[k];
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === "string" && typeof vb === "string") return va.localeCompare(vb) * sort.dir;
      return ((va as number) - (vb as number)) * sort.dir;
    });
  }, [allRows, sort, q]);

  const toggle = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 1 ? -1 : 1 }
        : { key, dir: key === "title" || key === "artist" || key === "album" ? 1 : -1 }
    );

  return (
    <div className="card fade-up" style={{ overflow: "hidden" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "14px 16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <div className="chart-title">
            Tracks{" "}
            <span className="muted num" style={{ fontWeight: 400, fontSize: 13 }}>
              · {rows.length}
            </span>
          </div>
          <div className="chart-summary">
            Click any column to sort. Sorted by {sort.key} {sort.dir === 1 ? "ascending" : "descending"}.
          </div>
        </div>
        <div className="input-wrap" style={{ width: 220, maxWidth: "100%" }}>
          <Icon name="search" size={15} />
          <input
            className="input input-search"
            placeholder="Filter tracks…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Filter tracks"
          />
        </div>
      </div>
      <div className="table-wrap">
        <table className="tracks">
          <thead>
            <tr>
              <th style={{ width: 30 }} className="num-col">
                #
              </th>
              {COLS.map((c) => (
                <th
                  key={c.key}
                  className={
                    (c.numeric ? "num-col " : "") +
                    (sort.key === c.key ? "sorted " : "") +
                    (c.hideSm ? "hide-sm" : "")
                  }
                  onClick={() => toggle(c.key)}
                  aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                >
                  <span className="th-in">
                    {c.label}
                    {sort.key === c.key && (
                      <Icon
                        name="chevDown"
                        size={12}
                        style={{ transform: sort.dir === 1 ? "rotate(180deg)" : "none" }}
                      />
                    )}
                  </span>
                </th>
              ))}
              <th style={{ width: 40 }} aria-label="Flags"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={`${t.index}`}>
                <td className="num-col t-num muted">{i + 1}</td>
                <td>
                  <div className="t-title">
                    {t.albumImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="t-thumb" src={t.albumImage} alt="" loading="lazy" />
                    ) : (
                      <span className="t-thumb" style={{ display: "grid", placeItems: "center" }}>
                        <Icon name="music" size={13} style={{ color: "var(--t-faint)" }} />
                      </span>
                    )}
                    <span className="t-name">
                      {t.spotifyUrl ? (
                        <a
                          href={t.spotifyUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "inherit", textDecoration: "none" }}
                        >
                          {t.title}
                        </a>
                      ) : (
                        t.title
                      )}
                    </span>
                    {t.isDup && (
                      <span className="dup-tag" title="Duplicate of another track">
                        DUP
                      </span>
                    )}
                    {t.isOutlier && (
                      <span className="out-tag" title="Sonic outlier in this playlist">
                        OUTLIER
                      </span>
                    )}
                  </div>
                </td>
                <td>{t.artist}</td>
                <td className="hide-sm">{t.album}</td>
                <td className="num-col">
                  {t.popularity === null ? (
                    <span className="muted">—</span>
                  ) : (
                    <span className="pop-cell" style={{ justifyContent: "flex-end" }}>
                      <span className="pop-bar">
                        <i style={{ width: `${t.popularity}%` }} />
                      </span>
                      <span className="num" style={{ minWidth: 20 }}>
                        {t.popularity}
                      </span>
                    </span>
                  )}
                </td>
                <td className="num-col num">{t.tempo ?? "—"}</td>
                <td className="num-col num">{t.energy ?? "—"}</td>
                <td className="num-col">
                  {t.explicit && (
                    <span className="exp-badge" title="Explicit">
                      E
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="state" style={{ padding: "40px 20px" }}>
            <div className="state-msg">No tracks match “{q}”.</div>
          </div>
        )}
      </div>
    </div>
  );
}
