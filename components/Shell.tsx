"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useMemo } from "react";
import { buildSuggestions, type SearchRow } from "@/lib/suggestions";
import { Playback } from "./Player";
import {
  Menu,
  House,
  History,
  Clock3,
  Settings,
  LayoutGrid,
  ListVideo,
  ThumbsUp,
  MonitorPlay,
  Search,
  Moon,
  Sun,
  X,
} from "lucide-react";
const groups = [
  [
    ["", "Home", House],
    ["continue", "Keep Watching", MonitorPlay],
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
export function Shell({
  children,
  searchRows,
}: {
  children: React.ReactNode;
  searchRows?: SearchRow[];
}) {
  const path = usePathname(),
    router = useRouter(),
    q = useSearchParams().get("q") || "";
  const [collapsed, toggle] = useState(false),
    [open, drawer] = useState(false),
    [searching, expand] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<SearchRow[]>();
  const [input, setInput] = useState(""),
    [active, highlight] = useState(-1);
  const suggest = useMemo(
    () => buildSuggestions(searchRows ?? rows ?? []),
    [searchRows, rows],
  );
  const matches = searching ? suggest(input) : [];
  const selected = matches[active];
  useEffect(() => {
    if (!searching || rows || searchRows) return;
    const controller = new AbortController();
    fetch("/api/suggestions", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : undefined))
      .then(setRows)
      .catch(() => {});
    return () => controller.abort();
  }, [searching, rows, searchRows]);
  function navigate(href: string) {
    drawer(false);
    expand(false);
    field.current?.blur();
    router.push(href);
  }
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
            if (selected) navigate(selected.href);
            else if (term) navigate("/search?q=" + encodeURIComponent(term));
            else field.current?.focus();
          }}
        >
          <button type="submit" aria-label="Search">
            <Search size={19} />
          </button>
          <input
            key={path + "?" + q}
            defaultValue={q}
            ref={field}
            maxLength={160}
            aria-label="Search lectures"
            type="search"
            placeholder="Search lectures, topics, or channels"
            autoComplete="off"
            role="combobox"
            aria-expanded={!!matches.length}
            aria-controls="search-options"
            aria-autocomplete="list"
            aria-activedescendant={
              selected ? "suggestion-" + active : undefined
            }
            onFocus={(e) => {
              setInput(e.currentTarget.value);
              highlight(-1);
              expand(true);
            }}
            onChange={(e) => {
              setInput(e.target.value);
              highlight(-1);
            }}
            onKeyDown={(e) => {
              if (!matches.length || !["ArrowDown", "ArrowUp"].includes(e.key))
                return;
              e.preventDefault();
              const next =
                e.key === "ArrowDown"
                  ? (active + 1) % matches.length
                  : active <= 0
                    ? matches.length - 1
                    : active - 1;
              highlight(next);
              document
                .getElementById("suggestion-" + next)
                ?.scrollIntoView({ block: "nearest" });
            }}
            onBlur={() => expand(false)}
          />
          <kbd>/</kbd>
          {matches.length > 0 && (
            <div
              className="suggestions"
              id="search-options"
              role="listbox"
              aria-label="Search suggestions"
            >
              {matches.map((item, i) => {
                const Icon =
                  item.kind === "category"
                    ? LayoutGrid
                    : item.kind === "video"
                      ? MonitorPlay
                      : Search;
                return (
                  <button
                    type="button"
                    key={item.href}
                    role="option"
                    id={"suggestion-" + i}
                    aria-selected={active === i}
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => navigate(item.href)}
                  >
                    <Icon size={18} />
                    <span>
                      <b>{item.label}</b>
                      <small>{item.detail}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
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
      <Playback>
        <main onClick={() => drawer(false)}>{children}</main>
      </Playback>
    </div>
  );
}
