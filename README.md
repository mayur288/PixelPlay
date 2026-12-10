# PixelPlay

A small beginner-friendly project to try the latest **Laravel for Rust**.

It is a simple image playground: upload a photo, run compress / convert / crop / resize / thumbnail / metadata, then see before/after and download the result.

## Laravel for Rust

Laravel publishes **two** Rust repos (same product, different roles — not two frameworks):

| Repo | What it is |
| --- | --- |
| [laravel/rust](https://github.com/laravel/rust) | App starter / skeleton (what you clone or get from `laravel new --rust`) |
| [laravel/rust-framework](https://github.com/laravel/rust-framework) | Core framework source (published on crates.io as `laravel-rust`) |

This project uses both correctly:

- App layout from **`laravel/rust`** (`0.x`)
- Dependency: **`laravel-rust = 0.2.0`** from crates.io (built from **`laravel/rust-framework`**)

Docs:

- Site: [https://laravel.com/rust](https://laravel.com/rust)
- Docs: [https://laravel.com/rust/docs](https://laravel.com/rust/docs)
- 0.x docs: [https://laravel.com/rust/docs/0.x](https://laravel.com/rust/docs/0.x)
- Crate: [https://crates.io/crates/laravel-rust](https://crates.io/crates/laravel-rust)

## What this app uses

- Laravel for Rust (API, queue, PostgreSQL)
- Inertia + React + TypeScript + Tailwind (UI)
- FastAPI + Pillow (image worker)
- Docker Compose (Postgres + worker)

## How to run

**Need:** Rust 1.99+, Node.js 22+, Docker.

```bash
# 1. Enter the project
cd PixelPlay

# 2. Create env and app key
cp .env.example .env
cargo run -- key:generate

# 3. Install JS deps
npm install

# 4. Start Postgres + image worker
docker compose up -d postgres image-worker

# 5. Create database tables
cargo run -- migrate

# 6. Start the app (API + queue + UI)
npm run dev
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

That’s it. Upload an image on the Playground, pick an operation, and check History for past jobs.

Commit `.env.example` only — never commit your real `.env`.

## Project docs

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [docs/API.md](docs/API.md)
- [docs/MCP_SETUP.md](docs/MCP_SETUP.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## License

**Educational / non-commercial use only.** See [LICENSE.md](LICENSE.md).

You may study, run, and modify PixelPlay for learning.  
**Commercial use is not allowed.** The software is provided **as is**, with **no warranty** and **no author responsibility** for how you use it.

2026-12-10T19:42:56+05:30
