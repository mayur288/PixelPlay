# MCP setup (FastAPI image worker)

PixelPlay exposes **Model Context Protocol** tools on the **image worker**, not on the Laravel API. The worker uses the official **Python MCP SDK** (`mcp` package) with FastAPI streamable HTTP.

## Endpoint

| Item | Value |
| --- | --- |
| URL | `http://localhost:8090/mcp/` |
| Transport | Streamable HTTP (`mcp.streamable_http_app`) |
| Server name | `PixelPlay Image Worker` |

In Docker Compose the worker publishes port **8090**. Health check: `GET http://localhost:8090/health`.

## Tools (6)

All tools accept **`image_path`** (relative to storage root) and/or **`image_id`** (UUID matching a file under `uploads/`). At least one is required.

| Tool | Purpose | Main arguments |
| --- | --- | --- |
| `compress_image` | Reduce size | `quality` (default 85) |
| `convert_image` | Change format | `format`: `jpeg`, `png`, `webp` |
| `crop_image` | Crop rectangle | `x`, `y`, `width`, `height` |
| `resize_image` | Resize | `width`, `height`, `preserve_aspect` |
| `thumbnail_image` | Thumbnail | `width`, `height`, `max_size` (default 256) |
| `read_image_metadata` | Width, height, format, size | _(none)_ |

Failed operations raise a tool error with the worker message (`status: failed`).

Implementation: `services/worker/app/mcp_tools.py`.

## Storage and Laravel history

- **`STORAGE_ROOT`**: must match Laravel `IMAGE_STORAGE_ROOT` (Compose: `/data/images` ↔ `./storage/app/images`).
- **`LARAVEL_API_URL`**: when set (Compose default `http://laravel-rust-api:8000`), each tool POSTs to `POST {LARAVEL_API_URL}/api/internal/processing-history` with `source: mcp`. Network failures are ignored so MCP still returns results.

**Typical workflow**

1. Upload via REST: `POST /api/images` → obtain `image_id`.
2. Call MCP tool with `image_id=...` (or `image_path=uploads/{uuid}.ext`).

## Running the worker locally (without full API in Docker)

```bash
cd services/worker
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export STORAGE_ROOT="../../storage/app/images"
export LARAVEL_API_URL="http://127.0.0.1:8000"
uvicorn app.main:app --host 0.0.0.0 --port 8090 --reload
```

MCP remains at `http://127.0.0.1:8090/mcp/`.

## Client configuration (examples)

Exact config depends on your MCP host. Point the server URL at the worker’s `/mcp/` path.

**Streamable HTTP / SSE MCP hosts** — use `http://localhost:8090/mcp/` when the worker is running locally or port-forwarded from Docker.

**Verify worker**

```bash
curl -s http://localhost:8090/health
```

**Python SDK (illustrative)**

The worker already registers tools via `@mcp.tool()`. To experiment from Python, use the SDK’s client APIs against the same streamable HTTP endpoint; refer to [Python MCP SDK docs](https://py.sdk.modelcontextprotocol.io/).

## Docker Compose

Service `image-worker` builds `services/worker/Dockerfile`, sets:

- `STORAGE_ROOT=/data/images`
- `LARAVEL_API_URL=http://laravel-rust-api:8000`
- `MAX_IMAGE_PIXELS` (Pillow limit)

Volume: `./storage/app/images:/data/images`.

## Security note

MCP and internal worker routes are **unauthenticated** in the current codebase. Do not expose port 8090 to the public internet without a reverse proxy, auth, or network isolation.