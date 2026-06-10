import Link from "next/link";
import { Icon, Logo } from "./icons";
import { signOutAction } from "@/lib/actions";

export function TopNav({
  active,
  user,
}: {
  active: "library" | "analysis";
  user: { name?: string | null; image?: string | null };
}) {
  const initials = (user.name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="topnav glass" role="banner">
      <div className="topnav-inner">
        <Link className="brand" href="/library" aria-label="PlaylistIQ home">
          <Logo />
          <span className="brand-name">
            Playlist<span>IQ</span>
          </span>
        </Link>

        <nav className="nav-pill glass" aria-label="Primary">
          <Link href="/library" aria-current={active === "library" ? "page" : undefined}>
            Library
          </Link>
          <span
            aria-current={active === "analysis" ? "page" : undefined}
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 600,
              fontSize: 13.5,
              padding: "8px 16px",
              borderRadius: 999,
              color: active === "analysis" ? "#fff" : "var(--t-faint)",
              background: active === "analysis" ? "var(--grad-soft)" : "transparent",
              boxShadow: active === "analysis" ? "inset 0 0 0 1px var(--line-strong)" : "none",
            }}
          >
            Analysis
          </span>
        </nav>

        <div className="nav-user">
          <span className="connected-chip hide-sm" title="Connected to Spotify">
            <span className="dot" /> Spotify connected
          </span>
          <form action={signOutAction} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="avatar" title={user.name ?? "Account"}>
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" />
              ) : (
                initials
              )}
            </span>
            <button className="icon-btn" type="submit" title="Sign out" aria-label="Sign out">
              <Icon name="logout" size={16} />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
