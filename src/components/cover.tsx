import type { CSSProperties } from "react";
import { Icon } from "./icons";

/** Playlist/album cover with a graceful fallback when there is no image. */
export function Cover({
  src,
  alt,
  size,
  radius = 6,
  style,
}: {
  src: string | null;
  alt: string;
  size?: number;
  radius?: number;
  style?: CSSProperties;
}) {
  const sz = size ? { width: size, height: size } : {};
  return (
    <div className="cover" style={{ ...sz, borderRadius: radius, ...style }}>
      {src ? (
        // Spotify serves covers from several CDN hosts; a plain img avoids
        // locking next/image to an allowlist that can drift.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" />
      ) : (
        <span className="cv-fallback" role="img" aria-label={alt}>
          <Icon name="music" size={size ? Math.max(16, size * 0.34) : 24} />
        </span>
      )}
    </div>
  );
}
