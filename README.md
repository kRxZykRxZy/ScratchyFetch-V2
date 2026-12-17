# ScratchyFetch v2

ScratchyFetch is an independent Scratch community explorer built with **Go**, **React** and **Vite**. The original project browsing, project pages, profiles and forum reader remain available. The Insights workspace adds historical project tracking, discovery, comparisons, a public community graph, a searchable local forum index, watchlists and a JSON developer API.

## What makes ScratchyFetch different

- **Discover and advanced search** — browse and filter public Scratch projects.
- **Trending radar** — capture popular project metrics and calculate changes between snapshots.
- **Time machine** — view historical project views, loves, favourites and remix counts.
- **Project comparisons** — compare two to five public projects side by side.
- **Community graph** — visualise a sample of a Scratcher's public followers and following accounts.
- **Forum archive** — index public category pages in small batches and search indexed posts.
- **Activity feed** — combine recent public projects with recently indexed forum posts.
- **Watchlist and saved searches** — keep local shortcuts and refresh watched project metrics.
- **Developer toolkit** — inspect and try the JSON API endpoints.
- **TurboWarp player** — run Scratch projects from their project pages.

Historical features deliberately start from the time data is first captured. ScratchyFetch does not invent historical values that it did not previously record. Forum search clearly reports that it covers indexed posts only; use the index controls to expand coverage in bounded batches.

## Architecture

```
cmd/server/             Go application entry point
internal/proxy/         Scratch API proxy and forum/profile scraper
internal/intelligence/  Snapshot store, trends, graph, forum index and JSON API
internal/views/         Local project view counter
internal/frontend/      React SPA static file server
web/src/pages/          Home, Explore, Projects, Users, Forums and Insights
```

## Run locally

Requirements: Go version specified in `go.mod`, Node.js 20 and npm.

```sh
cd web
npm install
npm run build
cd ..
go test ./...
go vet ./...
go run ./cmd/server
```

Visit `http://localhost:8080`.

For frontend development, run `go run ./cmd/server` in one terminal and `npm run dev` in `web/` in another. The Vite development server proxies API requests to port 8080.

## Data persistence

The intelligence service stores `snapshots.json` and `forum-index.json` under `SCRATCHYFETCH_DATA_DIR`. The default is `./data`.

For production, set `SCRATCHYFETCH_DATA_DIR` to a mounted persistent disk directory. Without a persistent disk, the host may discard the history when the container is replaced or redeployed. The store uses atomic file replacement and bounded retention (up to 100,000 snapshots and 50,000 indexed posts); it is intentionally a lightweight single-instance store, not a multi-replica database.

## Intelligence API

All endpoints return JSON under `/api/intelligence/`:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Store health and coverage |
| GET | `/catalog` | API endpoint catalogue |
| GET | `/trending` | Popular projects and observed growth |
| GET | `/activity` | Recent projects and indexed forum posts |
| GET | `/snapshot?id=PROJECT_ID` | Capture current project metrics |
| GET | `/history?id=PROJECT_ID` | Historical project snapshots |
| GET | `/compare?ids=ID1,ID2` | Compare two to five projects |
| GET | `/graph?username=USERNAME` | Public follower/following graph |
| GET | `/forum-search?q=QUERY` | Search indexed public forum posts |
| POST | `/forum-index?category=1&page=1` | Index up to three topics from one category page |

The forum indexer intentionally limits each request to three topics to bound upstream traffic. Repeat the request with other page numbers to expand its coverage.

## Deployment

The Dockerfile builds the Vite frontend and Go server into one container. Set `PORT` as needed and configure `SCRATCHYFETCH_DATA_DIR` to the persistent disk mount path on your host. No database credentials or external API keys are required.

## License

MIT


Additional user intelligence endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/intelligence/snapshot-user?username=USERNAME` | Capture sampled public user metrics. |
| GET | `/api/intelligence/history-user?username=USERNAME` | Historical sampled follower, following and project metrics. |
| GET | `/api/intelligence/compare-users?usernames=USER1,USER2` | Compare two to five users using bounded samples. |

User comparison and history metrics are deliberately labelled as samples: follower and following requests are capped at 25 accounts, and the public project sample is capped at 40. They are not claimed to be complete account totals.


## Daily discovery and forum search details

- `GET /api/intelligence/discoveries` returns a daily rotation of live Scratch recent and popular projects.
- `GET /api/intelligence/forum-search?q=WORDS&author=USERNAME&category=CATEGORY_ID` supports keyword, author and category filters. Any filter may be used on its own.
- `POST /api/intelligence/forum-index?category=1&page=1&topic_page=1` indexes up to three topics from the selected category listing page and the chosen page inside each topic. Repeating with different `page` and `topic_page` values grows the archive while keeping each request bounded.

The Insights overview can be customised by showing or hiding quick tools, trending radar and the community timeline. Preferences, watchlists and saved searches are stored locally in the browser.


Project search supports keyword, creator substring, minimum loves/views, shared-date range and sort order (views, loves or recently shared). Forum archive searches can be narrowed by author and category, including searches with only filters and no keyword text.

Forum index batches persist once per batch rather than rewriting the JSON index for each individual post. Re-indexing the same topic/post replaces its stored document instead of creating a duplicate.
