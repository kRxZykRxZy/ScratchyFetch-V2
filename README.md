# ScratchyFetch

A full-stack web application that lets you view everything about Scratch — projects, users, forums, and more — with a TurboWarp-powered project player embedded right on project pages.

Built with **Go** (backend) + **React + Vite** (frontend), served from a single Go binary.

## Features

- **Project browsing** — Explore popular, recent, and trending Scratch projects
- **Project pages** — Full project details with embedded TurboWarp player to run projects in-browser
- **User profiles** — View any Scratcher's profile and their shared projects
- **Forums** — Browse Scratch discussion forum topics
- **Search** — Search for projects across Scratch
- **API proxy** — All Scratch API requests proxied through the Go backend to avoid CORS issues
- **View tracking** — Project view counts tracked locally
- **Docker** — Single-container deployment with multi-stage build
- **Local dev** — Run with standard `go run` and `npm run dev`

## Architecture

```
scratchyfetch/
├── cmd/server/          # Go application entry point
├── internal/
│   ├── proxy/           # Reverse proxy to api.scratch.mit.edu
│   ├── views/           # Local view counter
│   └── frontend/        # Embedded React SPA server
├── web/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/  # Navbar, ProjectCard
│   │   ├── pages/       # Home, Explore, ProjectView, UserPage, Forums
│   │   ├── hooks/       # useProject
│   │   └── lib/         # API client
│   ├── dist/            # Built frontend (generated)
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
├── Dockerfile           # Multi-stage build (Node + Go + Alpine)
├── go.mod
└── README.md
```

## Routes

| Route | Description |
|-------|-------------|
| `/` | Home page with featured projects |
| `/explore` | Browse/search projects |
| `/projects/:id` | Project page with TurboWarp iframe player |
| `/users/:username` | User profile and their projects |
| `/forums` | Scratch forum topics |
| `/api/proxy/*` | Proxy to Scratch API (e.g. `/api/proxy/users/griffpatch`) |
| `/api/views/:id` | POST to increment project view count |

## Running Locally (without Docker)

### Prerequisites
- Go 1.26+
- Node.js 18+ and npm

### Option 1: Run everything together

```bash
# 1. Build the frontend
cd web
npm install
npm run build
cd ..

# 2. Run the Go server
go run ./cmd/server
```

Then visit http://localhost:8080

### Option 2: Run frontend and backend separately (for development)

Terminal 1 — Backend:
```bash
go run ./cmd/server
```

Terminal 2 — Frontend (Vite dev server):
```bash
cd web
npm install
npm run dev
```
Then visit http://localhost:5173 (Vite proxies `/api` to localhost:8080)

## Running with Docker

```bash
# Build the image
docker build -t scratchyfetch .

# Run the container
docker run -p 8080:8080 scratchyfetch
```

Then visit http://localhost:8080

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | HTTP server port |

## API Endpoints Proxied

The Go backend proxies all requests from `/api/proxy/` to `https://api.scratch.mit.edu/`. For example:

- `GET /api/proxy/users/griffpatch` → `https://api.scratch.mit.edu/users/griffpatch`
- `GET /api/proxy/projects/123456789` → `https://api.scratch.mit.edu/projects/123456789`
- `GET /api/proxy/explore/projects?mode=popular&limit=40` → Scratch explore API

## TurboWarp Integration

Project pages embed `https://turbowarp.org/embed/:project_id` in an iframe, allowing users to run Scratch projects directly within ScratchyFetch without leaving the site.

## License

MIT
