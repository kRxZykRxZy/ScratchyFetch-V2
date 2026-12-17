# ScratchyFetch v2

ScratchyFetch is an independent Scratch community explorer built with **Go**, **React** and **Vite**. It provides project discovery, live statistics, comparisons, a public community graph, and a Time Machine that reads existing historical records from the Scrabase API.

## Historical data: Scrabase

ScratchyFetch does **not** run a crawler, collect historical snapshots, index forum posts, or persist a copy of Scratch community data. Historical records are requested on demand from the public Scrabase API.

| Feature | Scrabase API |
|---|---|
| Project edit/version history | `GET /v1/projects/{id}/history` |
| Project statistics history | `GET /v1/projects/{id}/stats` |
| User profile edit history | `GET /v1/users/{username}/history` |
| Forum search | `GET /v1/forums/search` |

The Go server proxies these read-only requests so the browser does not depend on cross-origin API access. Results are not written to local files or databases. Scrabase may not have archived every project or profile, and its API availability and terms apply.

Scrabase API documentation: https://scrabase.weredime.dev/docs

## Features

- **Discover and advanced search** — browse and filter public Scratch projects.
- **Popular now** — current results from Scratch's live popular feed; no locally calculated growth.
- **Daily discoveries** — combine current recent and popular project results.
- **Time Machine** — browse archived project revisions, historical project statistics and user profile revisions from Scrabase.
- **Forum archive search** — search Scrabase's existing forum archive, with author, forum and sort filters.
- **Project comparisons** — compare current statistics for two to five projects.
- **Community graph** — visualise a bounded sample of public follower/following relationships.
- **Watchlist and saved searches** — save browser-local shortcuts; watchlist refreshes read current Scratch stats without recording them.
- **Developer toolkit** — inspect and try the JSON API endpoints.
- **TurboWarp player** — run Scratch projects from their project pages.

## Architecture

```
cmd/server/             Go application entry point
internal/proxy/         Scratch API proxy and forum/profile reader
internal/intelligence/  Read-only Scratch and Scrabase API adapters
internal/views/         ScratchyFetch page-view counter
internal/frontend/      React SPA static file server
web/src/pages/          Home, Explore, Projects, Users, Forums and Insights
```

There is no intelligence crawler, snapshot collector, forum indexer, or local historical-data store. The intelligence package has no startup collection task and does not create a data directory.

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

## Intelligence API

All endpoints return JSON under `/api/intelligence/`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Confirm local indexing and persistence are disabled |
| GET | `/catalog` | API endpoint catalogue |
| GET | `/trending` | Current popular Scratch projects |
| GET | `/discoveries` | Current recent and popular Scratch projects |
| GET | `/activity` | Current recent public projects |
| GET | `/snapshot?id=PROJECT_ID` | Fetch current project statistics only; does not save |
| GET | `/history?id=PROJECT_ID&limit=50&offset=0` | Scrabase project edit history |
| GET | `/project-stats?id=PROJECT_ID&limit=100&offset=0` | Scrabase historical project statistics |
| GET | `/history-user?username=USERNAME&limit=50&offset=0` | Scrabase user profile edit history |
| GET | `/forum-search?q=QUERY&sort=relevance` | Search Scrabase's existing forum archive |
| GET | `/compare?ids=ID1,ID2` | Compare current project statistics |
| GET | `/compare-users?usernames=USER1,USER2` | Compare bounded live user samples |
| GET | `/graph?username=USERNAME` | Live public follower/following graph |

Pagination parameters are passed through to Scrabase. Project IDs and usernames are validated before upstream requests. The server limits response bodies and applies request timeouts.

## Deployment

The Dockerfile builds the Vite frontend and Go server into one container. Set `PORT` as needed. No historical-data volume, database, crawler configuration or Scrabase API key is required.

## License

MIT
