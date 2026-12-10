# PixelPlay architecture

## Purpose

PixelPlay demonstrates a split architecture: a durable **orchestration layer** (Laravel for Rust + PostgreSQL) and a **stateless image processor** (FastAPI + Pillow). Clients use one REST API for uploads, job lifecycle, and downloads. MCP clients can call the same image operations on the worker without going through Laravel for each request.

## Components

### Laravel for Rust API (`pixelplay`, port 8000)

- **REST API** under `/api/*` (see [API.md](API.md)).
- **Inertia UI**: `/` (playground), `/history`.
- **Models**: `Image`, `ProcessingJob` (UUID primary keys, JSONB parameters).
- **Upload pipeline**: validate file → store under `images` disk → optional metadata fetch from worker → return `Image` JSON.
- **Processing pipeline**: create `ProcessingJob` → dispatch `ProcessImage` queue job → return job JSON immediately.

### Database queue worker

Same binary as the API: `pixelplay queue:work --concurrency=4`. Picks `ProcessImage` jobs, sets status to `processing`, calls the FastAPI worker over HTTP, updates job row with outputs or errors.

### PostgreSQL

Source of truth for images and jobs. Does not store image binaries.

### FastAPI image worker (port 8090)

- **Health**: `GET /health`
- **Internal HTTP** (used by Laravel queue jobs):
  - `POST /internal/process-image`
  - `POST /internal/image-metadata`
- **MCP**: mounted at `/mcp/` (streamable HTTP), six tools in `services/worker/app/mcp_tools.py`.
- **Storage**: reads/writes under `STORAGE_ROOT` (`uploads/`, `processed/`, `thumbnails/`).

When MCP tools run with `LARAVEL_API_URL` set, successful operations POST to Laravel `POST /api/internal/processing-history` for audit/history (best-effort; failures are swallowed).

### Shared filesystem

`IMAGE_STORAGE_ROOT` (API) and `STORAGE_ROOT` (worker) must point at the same directory. In Docker Compose both mount `./storage/app/images:/data/images`.

## Request flows

### Upload + process (REST)

```mermaid
sequenceDiagram
    participant Client
    participant API as Laravel API
    participant DB as PostgreSQL
    participant Q as Queue worker
    participant W as FastAPI worker
    participant Disk as Image storage

    Client->>API: POST /api/images (multipart)
    API->>Disk: store uploads/{uuid}.ext
    API->>W: POST /internal/image-metadata
    API->>DB: insert images
    API-->>Client: Image JSON

    Client->>API: POST /api/images/{id}/process
    API->>DB: insert processing_jobs (pending)
    API->>Q: dispatch ProcessImage
    API-->>Client: ProcessingJob JSON

    Q->>DB: status processing
    Q->>W: POST /internal/process-image
    W->>Disk: write processed/ or thumbnails/
    W-->>Q: result JSON
    Q->>DB: status completed + output_path
    Client->>API: GET /api/jobs/{id}
    Client->>API: GET /api/jobs/{id}/download
```

### MCP direct processing

```mermaid
sequenceDiagram
    participant Agent as MCP client
    participant W as FastAPI /mcp
    participant Disk as Image storage
    participant API as Laravel API

    Agent->>W: tool call (e.g. resize_image)
    W->>Disk: read/write
    opt LARAVEL_API_URL set
        W->>API: POST /api/internal/processing-history
        API->>API: insert ProcessingJob
    end
    W-->>Agent: tool result
```

Uploads for MCP workflows typically still go through `POST /api/images` so `image_id` resolves under `uploads/`.

## Code map

| Area | Path |
| --- | --- |
| API routes | `src/routes/api.rs` |
| Handlers | `src/http/handlers/{health,images,jobs,internal}.rs` |
| Queue job | `src/jobs/process_image.rs` |
| Worker HTTP client | `src/services/image_worker_client.rs` |
| Worker service | `services/worker/app/` |
| Migrations | `database/migrations/` |
| Frontend | `resources/js/pages/` |

## Operations

| `operation` (API) | Worker behavior | Output location |
| --- | --- | --- |
| `compress` | JPEG/WebP-style quality | `processed/` |
| `convert` | Target format jpeg/png/webp | `processed/` |
| `crop` | Rectangle x,y,width,height | `processed/` |
| `resize` | Width/height, optional aspect | `processed/` |
| `thumbnail` | max_size or dimensions | `thumbnails/` |
| `metadata` | Read dimensions/format | no new file (metadata on job) |

Older aliases such as `generate_thumbnail` / `extract_metadata` are normalized to `thumbnail` / `metadata` before storage. Processed files are named `{original}-{operation}-{shortid}.{ext}` (for example `green-compress-a1b2c3d4.png`).

## Deployment modes

1. **Full Compose**: API, queue, Postgres, worker — see root README.
2. **Hybrid**: `postgres` + `image-worker` in Docker; API + queue on host with shared `storage/app/images`.
3. **Tests**: `cargo test` uses in-memory/sqlite or test DB per Laravel test harness; production path is PostgreSQL.

## Non-goals (current codebase)

- Kafka event bus (deferred in feasibility doc).
- MCP inside Laravel (MCP lives on FastAPI only).
- Authentication on public API routes (handlers use `#[validate(anyone)]` for uploads/process).