"use client";
import { useState, useEffect, useRef } from "react";
import { progress, read } from "@/lib/library";
import { update } from "./Library";
declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
  }
}
let ready: Promise<void> | undefined;
function load() {
  if (window.YT?.Player) return Promise.resolve();
  return (ready ??= new Promise<void>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      ready = undefined;
      reject();
    };
    document.head.appendChild(script);
  }));
}
export function Player({ id }: { id: string }) {
  const container = useRef<HTMLDivElement>(null),
    [failed, error] = useState(false);
  useEffect(() => {
    let active = true,
      playing = false,
      player: YT.Player | undefined;
    function tick() {
      if (!playing || !player?.getCurrentTime) return;
      const seconds = Math.floor(player.getCurrentTime());
      if (Number.isFinite(seconds)) update((s) => progress(s, id, seconds));
    }
    const timer = setInterval(tick, 10000);
    window.addEventListener("pagehide", tick);
    load()
      .then(() => {
        if (!active || !container.current) return;
        const el = document.createElement("div");
        container.current.replaceChildren(el);
        const previous = read(localStorage).history[id];
        player = new YT.Player(el, {
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: {
            origin: location.origin,
            playsinline: 1,
            start: previous && !previous.done ? previous.seconds : 0,
          },
          events: {
            onError: () => error(true),
            onStateChange: (e) => {
              if (!active) return;
              if (e.data === YT.PlayerState.ENDED) {
                playing = false;
                update((s) => progress(s, id, 0, true));
              } else if (e.data === YT.PlayerState.PLAYING) {
                playing = true;
                tick();
              } else if (e.data === YT.PlayerState.PAUSED) {
                tick();
                playing = false;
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
      clearInterval(timer);
      window.removeEventListener("pagehide", tick);
      player?.destroy();
    };
  }, [id]);
  return (
    <>
      <div ref={container} className="aspect-video min-h-[200px] bg-black" />
      {failed && (
        <p className="my-3">
          Playback is unavailable here. Check your connection or open the
          lecture on YouTube.
        </p>
      )}
    </>
  );
}
