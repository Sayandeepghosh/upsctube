# UPSCTube

[Browse the live catalogue](https://sayandeepghosh.github.io/upsctube/) · [Courses](https://sayandeepghosh.github.io/upsctube/#/playlists) · [Deployment status](https://github.com/Sayandeepghosh/upsctube/actions/workflows/pages.yml)

## GitHub Pages

The Pages build checks every syllabus topic for a playable lecture before publishing. If coverage fails, replace unavailable sources and rerun the workflow.

The public version uses the same React screens as the local Next.js app. Hash links work on reload at the project URL. Searching, filtering, shuffling and library lookups run in your browser against a published snapshot. Progress stays on the current device and origin. Playback uses the official embedded YouTube player.

GitHub Pages serves static files. The [maintainer page](https://sayandeepghosh.github.io/upsctube/#/admin) links to repository controls protected by GitHub sign-in. The full password-protected importer and SQLite administration run locally. The local database and personal library are never uploaded.

The Pages workflow runs on main pushes, manual dispatch and daily at 22:17 UTC (03:47 IST the next day). It builds a fresh temporary SQLite catalogue from `catalogue.json` using the Actions secret `YOUTUBE_API_KEY` only during import. It publishes only the contents of `dist/`. A failed build leaves the last successful deployment in place. The web client stops displaying expired snapshots. Review Actions failures and rerun after fixing unavailable sources or quota issues. For a fork, enable Pages with GitHub Actions, configure that secret, update the repository links and run the workflow on main.

To change the public sources, edit the curated IDs, language, subject and topic in `catalogue.json`, or use the local admin panel followed by `npm run pages:sources`. That command replaces the source list from the local database, so review the diff before committing and pushing. Changes made only on localhost stay local. The next successful deployment picks up additions to existing YouTube playlists automatically. Run `npm run pages:build` to build a static preview from an initialized local catalogue. The deployment-only `pages:import` command requires an empty, migrated and seeded database.

UPSCTube is a local-first catalogue of curated UPSC Civil Services lectures. Ordinary visitors need no account. The home feed, categories, playlists, search and recommendations query SQLite. Only an authenticated curator or the local sync command can request catalogue metadata from YouTube. The watch page loads the official YouTube player.

## Windows quick start

Install [Node.js 24 LTS](https://nodejs.org/en/download) using the Windows installer with npm and PATH enabled. Open a new PowerShell window in the project directory. Use npm.cmd if PowerShell blocks npm.ps1.

```powershell
node --version
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run db:setup
npm.cmd run dev
```

Open [UPSCTube](http://127.0.0.1:3000). Stop the server with Ctrl+C. On subsequent launches only run `npm.cmd run dev`. Keep using the same hostname, port and browser profile for your library.

The setup script creates the file if necessary, generates Prisma Client, deploys the checked-in migrations and seeds 26 subjects with 117 topics. Repeating it preserves the catalogue. Stop running servers before regenerating Prisma on Windows if the engine is locked. The default database is `prisma/dev.db`. Avoid simultaneous edits from other devices or file synchronization services. Prefer a local, unsynced directory for SQLite and credentials.

The initial catalogue is intentionally empty. No API key is required to explore the interface. The empty state disappears after importing a playable lecture.

## Configure the server

1. Create or select a project in the [Google Cloud console](https://console.cloud.google.com/). Enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
2. In [Credentials](https://console.cloud.google.com/apis/credentials), choose **Create credentials → API key**. Restrict the key to YouTube Data API v3. If hosting with a stable outbound IP address, restrict server use to that address. See the [API setup guide](https://developers.google.com/youtube/v3/getting-started) and [Google API key guidance](https://cloud.google.com/docs/authentication/api-keys-best-practices).
3. Edit the local `.env` file. Set YOUTUBE_API_KEY and a long, unique ADMIN_PASSWORD. Keep the names below. Environment files, real databases and build output are ignored by Git. Keep these values out of client code, logs and NEXT_PUBLIC variables. Use the same server environment for Next.js and the CLI. If using an environment file, use `.env` for both.
4. Restart the server after changing credentials. Without ADMIN_PASSWORD the admin API rejects all requests. Without YOUTUBE_API_KEY you can manage existing records but imports and refreshes will report a configuration error.

```dotenv
DATABASE_URL="file:./dev.db"
YOUTUBE_API_KEY=
ADMIN_PASSWORD=
```

## Add real lectures

1. Find a public playlist on a reputable channel such as Drishti IAS, Vision IAS or Sansad TV. Open the playlist on YouTube and copy the share URL containing the list parameter. Verify the subject, relevance and spoken language yourself.
2. Open [Catalogue admin](http://127.0.0.1:3000/admin) and sign in. The page keeps the credential in memory until sign-out or reload and sends it in an authorization header to the same origin. Use HTTPS outside loopback.
3. Under **Playlists**, enter the URL or playlist ID. For a batch, use one per line with the same classification. Use the editorial title only when you want to override the playlist name. Leave it blank to retain each original title. Choose the subject, optional subcategory, spoken language and enabled state, then select **Import**. Use **Videos** for one standalone lecture.
4. Check **Sync log** for errors and counts. Under **Videos**, filter unavailable entries or search by ID. Unlisted, private, missing, deleted and non-embeddable entries are excluded from public results. The API may omit the exact reason. YouTube can still restrict playback by viewer or region.
5. **Edit** changes classification without another API call. Each video ID has one language. Courses share a single video record. Separate manual classifications survive sync and take precedence over inherited topics. A course excludes videos whose language differs from its own. Check shared lectures when changing course languages. The first occurrence of a repeated ID within a course determines its position.
6. Disable a playlist to hide its exclusive lectures. Removing it preserves independently imported and shared lectures. Removing a video directly unlinks it everywhere. Syncing its source may bring it back. These operations only affect UPSCTube.

## Browse and study

- Home has a six-hour shuffle seed and a **Shuffle** button. Pages preserve the seed. A mix of subject, channel, language and publication age determines the order. Imports or removals during paging can change the available set.
- **Categories → Indian Polity and Governance** lists only languages with playable content. The last choice is remembered per subject and shared with its subcategories where available. Hindi and Hinglish are distinct. Home ignores subject preferences.
- The search field or **/** searches local SQLite FTS5 across titles, descriptions, channels, course titles and topics. It matches word prefixes including Devanagari. Type to see subjects, topics, channels and lectures. Use the arrow keys and Enter to open a suggestion, or press Enter without a selection to search.
- **Keep Watching** lists unfinished lectures with saved timestamps, most recent first. Playback resumes in the same browser on the same site. The picture-in-picture button uses a separate floating window when supported and an in-page mini player otherwise. YouTube may require pressing Play after moving the player.
- **Watch Later**, **Liked**, history, progress and language choices live in browser storage. The library sends batches of video IDs to the site's read-only catalogue lookup to display current metadata. It creates no user profile. Playback updates on play, pause, end, page exit and approximately every three seconds while playing. Resume depends on player support. **Settings → Clear local data** removes personal state on that device.
- Install the production site through a supporting browser on HTTPS or loopback. The service worker caches the offline shell and app icons. After an online visit, open or reload the app offline to see local library entries and recently viewed metadata. Cached titles expire after at most one day and never outlive their catalogue window. Older entries show their ID. Thumbnails, new searches and playback need connectivity. No YouTube video or player files are cached by UPSCTube.

## Synchronization and retention

Use **Sync** on an individual source or **Sync all sources** in the admin panel. Sync checks the complete current sequence for additions, removals, reordering and availability. The importer follows [playlist pagination](https://developers.google.com/youtube/v3/docs/playlistItems/list), deduplicates IDs and requests up to 50 video details per batch. Metadata is fetched before a single transaction replaces membership and refreshes search. Errors preserve previously usable records until expiry. Quota errors stop the current batch. Network, rate-limit and server errors use bounded backoff. Wait for quota to reset before retrying exhausted requests.

```powershell
npm.cmd run sync
npm.cmd run sync -- --purge-only
```

The first command refreshes all sources, including disabled playlists, then removes expired data. The second only runs cleanup. Failed refreshes return a nonzero exit code. The CLI removes unrefreshed records and logs at 29 days, including stale source records. Keep a separate list of curated URLs for reimport if a source repeatedly fails. Public queries also exclude expired metadata. Review [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies) before deployment.

**No scheduler is installed.** Configure a daily run before collecting a persistent catalogue. In Windows Task Scheduler create a daily task, select the full path returned by `(Get-Command npm.cmd).Source`, use arguments `run sync`, and set **Start in** to the project directory. Use an account with access to the database and environment. Enable running missed tasks when the computer returns. Avoid overlapping jobs. Run the CLI on return after long downtime.

For a Linux host with npm on the job's PATH, an example crontab entry is

```cron
15 3 * * * cd /srv/upsctube && npm run sync >> /var/log/upsctube-sync.log 2>&1
```

Monitor job exit codes and quota. Use a writable log location and rotate it. Manual browser sync alone does not schedule retention cleanup.

## Verification

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd start -- -H 127.0.0.1 -p 3000
```

Tests use temporary SQLite files with the actual migrations and mocked YouTube responses. They check the database path before seeding. They require no Google credential and never seed the public catalogue. After configuring live content, check Home, switch Polity between English and Hindi, start a complete course, play a lecture, save it, reload Watch Later and return Home. Confirm that the mixed-language feed returns. Verify the [official player](https://developers.google.com/youtube/iframe_api_reference) with your intended deployment origin and browser.

## Production deployment

Use a single persistent Node.js 24 host with a writable local disk. Ephemeral storage and separate replicas cannot share this SQLite database reliably.

1. Transfer the source and lockfile, excluding local secrets, SQLite files, node_modules and .next. Install dependencies on the target OS with `npm ci`, including development tools for migrations, builds and the sync CLI.
2. Set the server variables above. Use an absolute persistent DATABASE_URL such as `file:/var/lib/upsctube/catalogue.db` outside the release directory. Protect the directory and secrets, and give write access to the service user. Back up before migrations with an SQLite-aware backup and enforce metadata expiry on backups.
3. Run `npm run db:setup`, then `npm run build`. Start `npm start -- -H 127.0.0.1 -p 3000` with a process supervisor. Restart after deployment.
4. Reverse proxy HTTPS to loopback, preserving the Host and Authorization headers. Keep authorization headers out of logs. Restrict access to /admin and /api/admin at the proxy if possible, set request size and rate limits and allow long-running imports. Leave the player referrer intact. The application also checks admin credentials and applies a per-process failed-attempt limit.
5. Set up the daily job, monitor sync failures and verify the manifest and offline fallback. Publish appropriate terms, privacy information and consent controls for your audience before making the service public.

## Code layout

The Next.js App Router uses server-rendered catalogue routes in `app/[[...route]]`, a separate admin screen and API routes. React components handle local state, accessibility controls and player events. Prisma models and SQL migrations are under `prisma`. Search and ranking live in `lib/catalogue.ts`. YouTube requests and transactions live in `lib/youtube.ts` and `lib/importer.ts`. The syllabus is maintained in `lib/subjects.ts`. The lockfile pins the tested dependency tree, including patched Prisma CLI configuration dependencies.
