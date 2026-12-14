"use client";
import { createContext, useContext, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { PictureInPicture2, X } from "lucide-react";
import { progress, read } from "@/lib/library";
import { formatTime } from "@/lib/subjects";
import { update, useLibrary } from "./Library";

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    documentPictureInPicture?: {
      requestWindow(options: {
        width: number;
        height: number;
      }): Promise<Window>;
    };
  }
}
const loading = new WeakMap<Window, Promise<void>>();
function load(host: Window & typeof globalThis) {
  if (host.YT?.Player) return Promise.resolve();
  const pending = loading.get(host);
  if (pending) return pending;
  const ready = new Promise<void>((resolve, reject) => {
    host.onYouTubeIframeAPIReady = () => resolve();
    const script = host.document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      loading.delete(host);
      reject();
    };
    host.document.head.appendChild(script);
  });
  loading.set(host, ready);
  return ready;
}
type Floating = { id: string; popup?: Window; autoplay: boolean };
const FloatingContext = createContext<{
  active?: Floating;
  open: (id: string, autoplay: boolean) => void;
  close: () => void;
} | null>(null);

// The floating player belongs to the shell so browsing other pages keeps it alive.
export function Playback({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<Floating>();
  const path = usePathname();
  const video = path.startsWith("/watch/") ? path.split("/")[2] : undefined;
  const current =
    active && (!video || active.id === video) ? active : undefined;
  if (active && !current) setActive(undefined);
  useEffect(() => () => active?.popup?.close(), [active]);
  function close() {
    active?.popup?.close();
    setActive(undefined);
  }
  async function open(id: string, autoplay: boolean) {
    let popup: Window | undefined;
    if (window.documentPictureInPicture) {
      try {
        popup = await window.documentPictureInPicture.requestWindow({
          width: 480,
          height: 270,
        });
        popup.document.title = "UPSCTube";
        popup.document.body.style.cssText =
          "margin:0;background:black;color:white;overflow:hidden";
        popup.addEventListener(
          "pagehide",
          () => setActive((old) => (old?.popup === popup ? undefined : old)),
          { once: true },
        );
      } catch {
        popup?.close();
        popup = undefined;
      }
    }
    setActive({ id, popup, autoplay });
  }
  return (
    <FloatingContext.Provider value={{ active: current, open, close }}>
      {children}
      {current &&
        (current.popup ? (
          createPortal(
            <Embed
              key={current.id}
              id={current.id}
              autoplay={current.autoplay}
              floating
            />,
            current.popup.document.body,
          )
        ) : (
          <aside className="mini-player" aria-label="Mini player">
            <div className="line px-3">
              <b>Mini player</b>
              <button
                onClick={close}
                className="icon"
                aria-label="Close mini player"
              >
                <X />
              </button>
            </div>
            <Embed
              key={current.id}
              id={current.id}
              autoplay={current.autoplay}
            />
          </aside>
        ))}
    </FloatingContext.Provider>
  );
}

export function Player({ id }: { id: string }) {
  const { active, open, close } = useContext(FloatingContext)!;
  const saved = useLibrary().history[id];
  const playing = useRef(false);
  return (
    <>
      {active ? (
        <div className="aspect-video min-h-[200px] bg-[var(--soft)] grid place-items-center">
          <button className="btn" onClick={close}>
            <PictureInPicture2 />
            Return video here
          </button>
        </div>
      ) : (
        <Embed id={id} playingRef={playing} />
      )}
      <div className="flex items-center gap-3 flex-wrap mt-3">
        <button
          className="btn"
          aria-pressed={!!active}
          onClick={() => (active ? close() : open(id, playing.current))}
        >
          <PictureInPicture2 />
          {active
            ? active.popup
              ? "Exit picture-in-picture"
              : "Close mini player"
            : "Picture-in-picture"}
        </button>
        {saved && !saved.done && saved.seconds > 0 && (
          <span className="muted text-xs">
            Progress saved at {formatTime(saved.seconds)}
          </span>
        )}
      </div>
    </>
  );
}
function Embed({
  id,
  autoplay = false,
  floating = false,
  playingRef,
}: {
  id: string;
  autoplay?: boolean;
  floating?: boolean;
  playingRef?: React.RefObject<boolean>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, error] = useState(false);
  useEffect(() => {
    const host = container.current!.ownerDocument.defaultView!;
    let active = true,
      playing = false,
      player: YT.Player | undefined;
    function playingNow(value: boolean) {
      playing = value;
      if (playingRef) playingRef.current = value;
    }
    function tick() {
      if (!playing || !player?.getCurrentTime) return;
      const seconds = Math.floor(player.getCurrentTime());
      if (Number.isFinite(seconds) && seconds > 0)
        update((s) => progress(s, id, seconds));
    }
    const timer = setInterval(tick, 3000);
    host.addEventListener("pagehide", tick);
    host.document.addEventListener("visibilitychange", tick);
    load(host)
      .then(() => {
        if (!active || !container.current) return;
        const el = host.document.createElement("div");
        container.current.replaceChildren(el);
        const previous = read(localStorage).history[id];
        player = new host.YT.Player(el, {
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: {
            origin: location.origin,
            playsinline: 1,
            autoplay: autoplay ? 1 : 0,
            start: previous && !previous.done ? previous.seconds : 0,
          },
          events: {
            onError: () => {
              if (active) error(true);
            },
            onStateChange: (e) => {
              if (!active) return;
              const states = host.YT.PlayerState;
              if (e.data === states.ENDED) {
                playingNow(false);
                update((s) => progress(s, id, 0, true));
              } else if (e.data === states.PLAYING) {
                playingNow(true);
                tick();
              } else if (e.data === states.PAUSED) {
                tick();
                playingNow(false);
              }
            },
          },
        });
      })
      .catch(() => {
        if (active) error(true);
      });
    return () => {
      tick();
      active = false;
      playingNow(false);
      clearInterval(timer);
      host.removeEventListener("pagehide", tick);
      host.document?.removeEventListener("visibilitychange", tick);
      player?.destroy();
    };
  }, [id, autoplay, playingRef]);
  return (
    <>
      <div
        ref={container}
        className="aspect-video min-h-[200px] bg-black"
        style={floating ? { width: "100vw", height: "100vh" } : undefined}
      />
      {failed && (
        <p className="my-3">
          Playback is unavailable here. Check your connection or open the
          lecture on YouTube.
        </p>
      )}
    </>
  );
}
