"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  Menu,
  House,
  History,
  Clock3,
  Settings,
  LayoutGrid,
  ListVideo,
  ThumbsUp,
  RectangleEllipsis,
  Search,
  Moon,
  Sun,
  X,
} from "lucide-react";
const groups = [
  [
    ["", "Home", House],
    ["longs", "Longs", RectangleEllipsis],
  ],
  [
    ["liked", "Liked", ThumbsUp],
    ["history", "History", History],
    ["later", "Watch Later", Clock3],
  ],
  [
    ["categories", "Categories", LayoutGrid],
    ["playlists", "Playlists", ListVideo],
  ],
  [["settings", "Settings", Settings]],
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    q = useSearchParams().get("q") || "";
  const [collapsed, toggle] = useState(false),
    [open, drawer] = useState(false),
    [searching, expand] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        drawer(false);
        expand(false);
        field.current?.blur();
      }
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          document.activeElement?.tagName || "",
        )
      ) {
        e.preventDefault();
        expand(true);
        field.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register(process.env.NEXT_PUBLIC_STATIC_PAGES ? "./sw.js" : "/sw.js")
        .catch(() => {});
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <div
      className={[
        "shell",
        collapsed ? "mini" : "",
        open ? "drawer" : "",
        searching ? "searching" : "",
      ].join(" ")}
    >
      <header>
        <div className="brand">
          <button
            className="icon"
            aria-label="Toggle sidebar"
            onClick={() =>
              matchMedia("(max-width: 850px)").matches
                ? drawer(!open)
                : toggle(!collapsed)
            }
          >
            {open ? <X /> : <Menu />}
          </button>
          <Link href="/" onClick={() => drawer(false)}>
            <img
              src={
                process.env.NEXT_PUBLIC_STATIC_PAGES
                  ? "./mark.svg"
                  : "/mark.svg"
              }
              width="34"
              height="34"
              alt=""
            />
            UPSC<span>Tube</span>
          </Link>
        </div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const term = field.current?.value.trim();
            if (term) {
              router.push("/search?q=" + encodeURIComponent(term));
              drawer(false);
              expand(false);
              field.current?.blur();
            }
          }}
        >
          <button type="submit" aria-label="Search">
            <Search size={19} />
          </button>
          <input
            key={q}
            defaultValue={q}
            ref={field}
            maxLength={160}
            aria-label="Search lectures"
            type="search"
            placeholder="Search lectures, topics, or channels"
            onFocus={() => expand(true)}
            onBlur={() => expand(false)}
          />
          <kbd>/</kbd>
        </form>
        <button
          aria-label="Toggle theme"
          title="Toggle theme"
          className="icon theme"
          onClick={() => {
            const root = document.documentElement;
            root.dataset.theme =
              root.dataset.theme === "dark" ? "light" : "dark";
            localStorage.setItem("up:theme", root.dataset.theme);
          }}
        >
          <Moon />
          <Sun />
        </button>
      </header>
      {open && (
        <button
          className="shade"
          onClick={() => drawer(false)}
          aria-label="Close sidebar"
        />
      )}
      <nav aria-label="Main">
        {groups.map((group, i) => (
          <div key={i}>
            {i === 1 && <small>Library</small>}
            {i === 2 && <small>Explore</small>}
            {group.map(([route, label, Icon]) => (
              <Link
                key={label}
                aria-label={label}
                title={label}
                aria-current={
                  path === "/" + route ||
                  (route && path.startsWith("/" + route + "/"))
                    ? "page"
                    : undefined
                }
                href={"/" + route}
                onClick={() => drawer(false)}
              >
                <Icon />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <main onClick={() => drawer(false)}>{children}</main>
    </div>
  );
}
