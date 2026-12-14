import { createRoot } from "react-dom/client";
import { Shell } from "../components/Shell";
import { renderCatalogue } from "../components/Catalogue";
import Missing from "../app/not-found";
import { locationParts, MissingRoute } from "./navigation";
import { createCatalogue, type Snapshot } from "./catalogue";

const root = createRoot(document.getElementById("root")!);
function message(title: string) {
  root.render(
    <div className="empty">
      <h1>{title}</h1>
      <button className="btn" onClick={() => location.reload()}>
        Try again
      </button>
      <a className="accent" href="./offline.html">
        View offline library
      </a>
    </div>,
  );
}
async function start() {
  const response = await fetch("./catalogue.json", { cache: "no-store" });
  if (!response.ok) throw Error("Catalogue unavailable");
  const snapshot: Snapshot = await response.json();
  const data = createCatalogue(snapshot);
  let revision = 0;
  async function draw() {
    const current = ++revision;
    if (!snapshot.expires || Date.now() >= snapshot.expires) {
      message("Catalogue refresh needed");
      return;
    }
    const { path, params } = locationParts();
    const route = path.split("/").filter(Boolean);
    try {
      const content =
        path === "/admin" ? (
          <div className="empty">
            <h1>Manage the catalogue</h1>
            <p>
              Only repository maintainers can publish source changes. Use the
              local admin panel to import and classify playlists, or edit the
              sources on GitHub.
            </p>
            <a
              className="btn primary"
              href="https://github.com/Sayandeepghosh/upsctube/edit/main/catalogue.json"
            >
              Edit sources on GitHub
            </a>
            <a
              className="btn"
              href="https://github.com/Sayandeepghosh/upsctube/actions/workflows/pages.yml"
            >
              Manage refreshes
            </a>
          </div>
        ) : (
          await renderCatalogue(data, { route }, Object.fromEntries(params))
        );
      if (current !== revision) return;
      root.render(<Shell searchRows={snapshot.entries}>{content}</Shell>);
      window.scrollTo(0, 0);
    } catch (e) {
      if (e instanceof MissingRoute)
        root.render(
          <Shell>
            <Missing />
          </Shell>,
        );
      else message("Unable to display this page");
    }
  }
  addEventListener("hashchange", draw);
  await draw();
}
start().catch(() => message("Unable to load the catalogue"));
