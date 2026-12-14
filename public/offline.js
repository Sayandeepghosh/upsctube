const lib = JSON.parse(localStorage.getItem("up:library") || "{}");
const titles = JSON.parse(localStorage.getItem("up:titles") || "{}");
for (const id in titles)
  if (!(titles[id].until > Date.now())) delete titles[id];
localStorage.setItem("up:titles", JSON.stringify(titles));
const main = document.querySelector("main");
for (const [title, ids] of [
  ["Watch Later", lib.later],
  ["Liked", lib.liked],
  [
    "History",
    Object.keys(lib.history || {}).sort(
      (a, b) => lib.history[b].at - lib.history[a].at,
    ),
  ],
]) {
  const h = document.createElement("h2"),
    ol = document.createElement("ol");
  h.textContent = title;
  main.append(h, ol);
  if (!ids?.length) ol.textContent = "No lectures saved.";
  for (const id of ids || []) {
    const li = document.createElement("li"),
      a = document.createElement("a"),
      meta = titles[id];
    a.href = "/watch/" + encodeURIComponent(id);
    a.textContent = meta ? meta.title + " · " + meta.channel : id;
    const p = lib.history[id];
    li.append(
      a,
      p?.done
        ? " · Watched"
        : p
          ? " · " + Math.floor(p.seconds / 60) + " min"
          : "",
    );
    ol.append(li);
  }
}
