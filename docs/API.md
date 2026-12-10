# PixelPlay REST API

Base path: **`/api`**. All JSON responses use typical Laravel validation error shapes on failure (`message`, field errors).

Default local URL: `http://localhost:8000/api`.

## Health

### `GET /health`

Liveness for the Laravel API.

**Response 200**

```json
{
  "status": "ok",
  "service": "pixelplay-api"
}
```

Related: framework route `GET /up` (not under `/api`).

---

## Images

### `POST /images`

Upload an image. Multipart form field name: **`image`**.

**Limits**

- Validation: image file, max **10240 KB** (~10 MB).
- Middleware: `LimitUploads::megabytes(12)`.

**Response 200** — `Image` object:

| Field | Type | Description |
| --- | --- | --- |
| `id` | UUID string | Primary key |
| `original_filename` | string | Client filename |
| `storage_path` | string | Relative path on `images` disk (e.g. `uploads/{uuid}.jpg`) |
| `mime_type` | string | Detected MIME |
| `file_size` | number | Bytes |
| `width`, `height` | number \| null | Set after worker metadata if available |
| `created_at`, `updated_at` | ISO 8601 | Timestamps |

**Example**

```bash
curl -s -F "image=@picture.png" http://localhost:8000/api/images
```

---

### `GET /images/{image}`

Fetch one image record by UUID.

**Response 200** — same shape as upload response.

---

### `GET /images/{image}/download`

Download the **original** uploaded file. Content-Disposition uses `original_filename`.

---

### `POST /images/{image}/process`

Enqueue processing. Creates a `ProcessingJob` and dispatches `ProcessImage` to the database queue.

**Body (JSON)**

| Field | Required | Description |
| --- | --- | --- |
| `operation` | yes | `compress`, `convert`, `crop`, `resize`, `thumbnail`, or `metadata` |
| `parameters` | no | Operation-specific object (default `{}`) |

**Parameters by operation**

| Operation | Parameters | Notes |
| --- | --- | --- |
| `compress` | `quality` (int, default 85) | 10–100 |
| `convert` | `format` | `jpeg`, `png`, or `webp` |
| `crop` | `x`, `y`, `width`, `height` | Pixel rectangle |
| `resize` | `width`, `height`, `preserve_aspect` | Omit dimension to auto-scale |
| `thumbnail` | `width`, `height`, `max_size` | Default `max_size` 256 |
| `metadata` | _(empty)_ | Updates image width/height when complete |

**Response 200** — `ProcessingJob` (status usually `pending`):

| Field | Type | Description |
| --- | --- | --- |
| `id` | UUID | Job id |
| `image_id` | UUID | Source image |
| `operation` | string | Requested operation |
| `parameters` | object | Stored parameters (+ metadata merged on success) |
| `status` | string | `pending`, `processing`, `completed`, `failed` |
| `output_path` | string \| null | Relative path under storage when done |
| `output_size` | number \| null | Processed file size |
| `output_format` | string \| null | e.g. `webp` |
| `output_width`, `output_height` | number \| null | Dimensions of output |
| `processing_time_ms` | number \| null | Worker timing |
| `error_message` | string \| null | Set when `failed` |
| `completed_at` | string \| null | When terminal |
| `created_at`, `updated_at` | string | Timestamps |

**Example**

```bash
curl -s -X POST "http://localhost:8000/api/images/$IMAGE_ID/process" \
  -H 'Content-Type: application/json' \
  -d '{"operation":"resize","parameters":{"width":800,"preserve_aspect":true}}'
```

Poll `GET /jobs/{id}` until `status` is `completed` or `failed`. Requires a running **queue worker**.

---

## Jobs

### `GET /jobs`

List recent jobs, newest first.

**Query**

| Param | Default | Range |
| --- | --- | --- |
| `limit` | 50 | 1–200 |

**Response 200** — array of `ProcessingJob`.

---

### `GET /jobs/{processing_job}`

Single job by UUID.

---

### `GET /jobs/{processing_job}/download`

Download the **processed** artifact.

**Errors**

- **409** — job not `completed` yet.
- **404** — no `output_path` (e.g. metadata-only jobs).

---

## Internal

### `POST /internal/processing-history`

Used by the FastAPI worker (MCP tools) to record processing in Laravel. Same validation openness as other API inputs (`anyone`).

**Body (JSON)**

| Field | Required | Description |
| --- | --- | --- |
| `operation` | yes | Operation name |
| `status` | yes | `pending`, `processing`, `completed`, `failed` (unknown → pending) |
| `image_id` | one of | UUID of existing image |
| `image_path` | one of | Relative `storage_path` to resolve image |
| `source` | no | e.g. `mcp` |
| `parameters` | no | JSON object |
| `output_path`, `output_size`, `output_format` | no | Result fields |
| `output_width`, `output_height` | no | |
| `processing_time_ms` | no | |
| `metadata` | no | Merged into `parameters.metadata` |
| `error` | no | Stored as `error_message` |

**Response 200** — created `ProcessingJob`.

Not intended for public clients; documented for operators and worker integration.

---

## Worker HTTP (not Laravel)

These run on **`IMAGE_WORKER_URL`** (default `http://127.0.0.1:8090`):

| Method | Path | Caller |
| --- | --- | --- |
| GET | `/health` | Ops |
| POST | `/internal/process-image` | Queue job |
| POST | `/internal/image-metadata` | Upload + metadata jobs |
| MCP | `/mcp/` | MCP clients |

See [MCP_SETUP.md](MCP_SETUP.md).