const root = new URL(self.registration.scope);
const cacheName = "upsctube-shell-" + root.pathname + "-v2";
const local = (part) => new URL(part, root).href;
const assets = [
  "offline.html",
  "offline.js",
  "mark.svg",
  "icon-192.png",
  "icon-512.png",
].map(local);
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith("upsctube-shell-" + root.pathname + "-v") &&
                k !== cacheName,
            )
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(root.href)) return;
  const path = new URL(request.url).pathname.slice(root.pathname.length);
  if (path === "admin" || path.startsWith("api/")) return;
  if (request.mode === "navigate")
    event.respondWith(
      fetch(request).catch(() => caches.match(local("offline.html"))),
    );
  else if (assets.includes(request.url))
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request)),
    );
});
