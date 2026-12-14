"use client";
import { useSyncExternalStore, useEffect, useState } from "react";
import Link from "next/link";
import { Clock3, ThumbsUp, History, MonitorPlay } from "lucide-react";
import {
  initial,
  read,
  save,
  historyIds,
  inProgressIds,
  type Library,
} from "@/lib/library";
import type { Lecture } from "@/lib/catalogue";
import { Videos } from "./Cards";
let cache: Library | undefined;
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  function refresh() {
    cache = read(localStorage);
    cb();
  }
  window.addEventListener("storage", refresh);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", refresh);
  };
}
export function update(fn: (l: Library) => Library) {
  try {
    cache = save(localStorage, fn);
    listeners.forEach((f) => f());
  } catch {
    alert("Enable browser storage or free up some space to save your library.");
  }
}
export function useLibrary() {
  return useSyncExternalStore(
    subscribe,
    () => (cache ??= read(localStorage)),
    () => initial,
  );
}
export function LibraryPage({
  list,
  localLookup,
}: {
  list: "later" | "liked" | "history" | "continue";
  localLookup?: (ids: string[]) => Lecture[];
}) {
  const lib = useLibrary();
  const [size, more] = useState(24);
  const allIds =
    list === "continue"
      ? inProgressIds(lib)
      : list === "history"
        ? historyIds(lib)
        : lib[list];
  const ids = allIds.slice(0, size);
  const [rows, set] = useState<Lecture[]>([]),
    [failed, error] = useState(false);
  const body = JSON.stringify(ids);
  useEffect(() => {
    const controller = new AbortController();
    async function fetchPage() {
      const entries: string[] = JSON.parse(body);
      if (localLookup) {
        set(localLookup(entries));
        return;
      }
      const all: Lecture[] = [];
      for (let i = 0; i < entries.length; i += 24) {
        const res = await fetch("/api/library", {
          method: "POST",
          body: JSON.stringify(entries.slice(i, i + 24)),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        all.push(...(await res.json()));
      }
      if (!controller.signal.aborted) {
        set(all);
        error(false);
      }
    }
    fetchPage().catch(() => {
      if (!controller.signal.aborted) error(true);
    });
    return () => controller.abort();
  }, [body, localLookup]);
  const [title, hint, Icon] = (
    {
      liked: ["Liked", "Like a lecture to find it here.", ThumbsUp],
      continue: [
        "Keep Watching",
        "Start a lecture and come back here to pick up where you left off on this device.",
        MonitorPlay,
      ],
      later: [
        "Watch Later",
        "Save lectures from the video menu to build your queue.",
        Clock3,
      ],
      history: [
        "History",
        "Your viewing history will appear here when you play a lecture.",
        History,
      ],
    } as const
  )[list];
  return (
    <>
      <div className="line">
        <h1>{title}</h1>
        {list === "history" && ids.length > 0 && (
          <button
            className="btn"
            onClick={() => {
              if (confirm("Clear history and progress on this device?"))
                update((s) => ({ ...s, history: {} }));
            }}
          >
            Clear history
          </button>
        )}
      </div>
      {!ids.length ? (
        <div className="empty">
          <Icon />
          <h2>{title} is empty</h2>
          <p>{hint}</p>
          <Link className="btn active" href="/">
            Browse home
          </Link>
        </div>
      ) : failed ? (
        <p>
          Unable to load saved lectures. Reconnect or{" "}
          <a href="/offline.html" className="accent">
            view offline library
          </a>
          .
        </p>
      ) : (
        <>
          <Videos
            items={rows}
            history={list === "history"}
            resume={list === "continue"}
          />
          {rows.length < ids.length && (
            <p>Some lectures are loading or no longer available.</p>
          )}
        </>
      )}
      {allIds.length > size && (
        <button className="btn mt-5" onClick={() => more(size + 24)}>
          Load more
        </button>
      )}
    </>
  );
}
export function Settings() {
  const lib = useLibrary();
  return (
    <div className="max-w-xl grid gap-6">
      <h1>Settings</h1>
      <div className="panel grid gap-4">
        <h2 className="flex gap-2">
          <MonitorPlay />
          Longs
        </h2>
        <label>
          Minimum lecture length
          <select
            className="field"
            value={lib.minimum}
            onChange={(e) =>
              update((s) => ({ ...s, minimum: Number(e.target.value) }))
            }
          >
            {[10, 20, 30, 45, 60, 90, 120].map((n) => (
              <option value={n} key={n}>
                {n} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="panel grid gap-4">
        <h2>On this device</h2>
        <p>
          Likes, saved lectures, viewing history, progress and subject languages
          are stored in this browser. Clearing them does not change your YouTube
          account.
        </p>
        <button
          className="btn"
          onClick={() => update((s) => ({ ...s, languages: {} }))}
        >
          Reset subject languages
        </button>
        <button
          className="btn"
          onClick={() => {
            if (confirm("Clear your entire local library and preferences?")) {
              update(() => initial);
              localStorage.removeItem("up:theme");
              localStorage.removeItem("up:titles");
              document.documentElement.dataset.theme = "light";
            }
          }}
        >
          Clear local data
        </button>
      </div>
      <p>
        Playback and thumbnails connect to YouTube, which may collect device and
        usage data.{" "}
        <a className="accent" href="https://www.youtube.com/t/terms">
          YouTube Terms
        </a>{" "}
        ·{" "}
        <a className="accent" href="https://policies.google.com/privacy">
          Google Privacy Policy
        </a>
      </p>
    </div>
  );
}
