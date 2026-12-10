# Local development

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Rust | **1.99+** (project `rust-version`; Docker build uses 1.100) | `cargo`, `rustfmt`, `clippy` |
| Node.js | **26** (see `package.json` `engines`) | Vite + Inertia frontend |
| Docker | Compose v2 | Postgres + worker (and optional full stack) |
| PostgreSQL client | optional | `psql` for debugging |

Python **3.12+** is needed only if you run the worker outside Docker (`services/worker`).

## First-time setup

```bash
git clone <repo>
cd PixelPlay
cp .env.example .env
# Set APP_KEY in .env (required for Laravel)

npm ci
cargo fetch
```

### Database and migrations

Start Postgres (hybrid or full Compose):

```bash
docker compose up -d postgres
```

Apply migrations on the host:

```bash
cargo run -- migrate
```

Or via installed CLI: `laravel migrate`.

### Image worker

**Option A — Docker (recommended)**

```bash
docker compose up -d image-worker
```

**Option B — Host Python**

```bash
cd services/worker
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export STORAGE_ROOT="$(pwd)/../../storage/app/images"
export LARAVEL_API_URL="http://127.0.0.1:8000"
uvicorn app.main:app --reload --port 8090
```

Ensure `storage/app/images/{uploads,processed,thumbnails}` exist (worker creates them on startup).

### Run the app on the host

Terminal 1 — API + queue + Vite (from repo root):

```bash
npm run dev
```

This runs:

- `cargo run` (HTTP server, default port from `SERVER_PORT` / 8000)
- `cargo run -- queue:work` (required for `/process`)
- Vite dev server for frontend assets

Or run pieces separately:

```bash
cargo run
cargo run -- queue:work --concurrency=4
npm run dev:vite
```

Open [http://localhost:8000](http://localhost:8000).

## Environment variables (dev)

Key entries in `.env`:

| Variable | Local hybrid example |
| --- | --- |
| `DATABASE_URL` | `postgres://pixelplay:pixelplay@127.0.0.1:5432/pixelplay` |
| `IMAGE_STORAGE_ROOT` | `storage/app/images` |
| `IMAGE_WORKER_URL` | `http://127.0.0.1:8090` |
| `QUEUE_CONNECTION` | `database` |
| `FILESYSTEM_DISK` | `images` |

Match Compose credentials in `docker-compose.yml` when using containerized Postgres.

## Tests and quality

```bash
cargo test
cargo clippy --all-targets
cargo fmt

npm run types:check
npm run check

cd services/worker && pytest   # worker unit tests
```

## Full Docker stack

Build and run API, queue, Postgres, and worker without local Rust/Node runtime:

```bash
docker compose up --build -d
docker compose exec laravel-rust-api ./pixelplay migrate
```

Frontend assets are built inside `docker/Dockerfile.rust` (`npm run build`).

## Project commands reference

| Command | Description |
| --- | --- |
| `laravel route:list` or `cargo run -- route:list` | Routes |
| `cargo run -- queue:work` | Process queued jobs |
| `npm run build` | Production frontend assets |

## Hybrid vs full Docker

| Mode | Run on host | Run in Docker |
| --- | --- | --- |
| Hybrid | `cargo` API, `queue:work`, Vite | `postgres`, `image-worker` |
| Full Compose | _(optional nothing)_ | all four services |

Shared volume path is critical: `./storage/app/images` must be the same tree the API and worker use.

## Troubleshooting dev

- **Port 5432/8000/8090 in use** — stop conflicting services or change Compose ports.
- **Queue jobs never run** — confirm `npm run dev:queue` or a `queue:work` process is active.
- **Worker connection** — `curl $IMAGE_WORKER_URL/health`.
- **Stale frontend** — restart Vite; for Docker API image, rebuild after UI changes.

See root [README.md](../README.md) for operational troubleshooting.