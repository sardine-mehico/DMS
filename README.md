# Document Management System

Self-hosted document repository for a single household. Drop files into Google Drive (or send them through Telegram, or upload through the web UI) and the app:

1. Reads each file with an AI (Gemini by default; OpenAI-compatible fallback supported).
2. Extracts structured fields — name, type, owner, category, vendor, dates, amount, tags, expiry, full-text.
3. Renames + moves the file to a "Processed" Drive folder.
4. Inserts a Postgres row so you can search, filter, sort, and edit from the browser.

Newly imported documents land in an **Inbox** queue. You review the AI's guess, correct anything, and click **Mark Processed**. The diff between AI's first guess and your correction feeds a **learning loop** that proposes new prose rules for your approval — the system gets smarter as you use it.

Plus: server-side paginated list page, reminder emails for expiring docs, a Telegram bot for upload + Q&A on the go, and a built-in user manual at `/manual.html`.

## Quick start with the prebuilt v1.1 image

The container image is published to GitHub Container Registry as `ghcr.io/sardine-mehico/dms:v1.1` (also tagged `:latest`). You need:

- Docker + Docker Compose v2
- A Postgres 16 database (the bundled `docker compose` brings one up alongside)
- An `.env` file (copy `.env.example` and fill it)

```bash
# 1. clone for the compose file + migration SQL
git clone https://github.com/sardine-mehico/DMS.git
cd DMS

# 2. configure
cp .env.example .env
# Edit .env: at minimum set POSTGRES_PASSWORD and APP_ENCRYPTION_KEY.
# Generate the encryption key with: openssl rand -hex 32

# 3. pull the prebuilt image
docker pull ghcr.io/sardine-mehico/dms:v1.1
docker tag ghcr.io/sardine-mehico/dms:v1.1 dms-app:latest

# 4. start db, migrate, start web + worker
docker compose --env-file .env -f docker/docker-compose.yml up -d db
docker compose --env-file .env -f docker/docker-compose.yml run --rm web npm run db:migrate
docker compose --env-file .env -f docker/docker-compose.yml up -d web worker

# UI at http://localhost:3010
```

Open the UI and finish setup in **System Settings** (paste Gemini key, Drive folder IDs, SMTP, etc.). Then click **User manual** in the top-right of the app for everything else — the manual is the source of truth for setup, features, and operations.

## Building locally instead of pulling

```bash
docker compose --env-file .env -f docker/docker-compose.yml build
docker compose --env-file .env -f docker/docker-compose.yml up -d db
docker compose --env-file .env -f docker/docker-compose.yml run --rm web npm run db:migrate
docker compose --env-file .env -f docker/docker-compose.yml up -d web worker
```

## External services it talks to

The app is self-contained at the *image* level (no external installs at runtime) but its purpose requires reaching cloud services you control:

| Service | Required? | Purpose | Where to get a key |
|---|---|---|---|
| Gemini API | ✱ yes | Primary AI extraction | https://aistudio.google.com/app/apikey |
| Google Drive | ✱ yes | Document store + scan pipeline | Cloud Console → service account → JSON |
| SMTP | recommended | Reminder emails | Your provider (Gmail, Postmark, SES, etc.) |
| OpenAI-compatible | optional | Fallback when Gemini fails or returns low confidence | OpenRouter or similar |
| Telegram bot | optional | Mobile upload + Q&A | https://t.me/BotFather |

Everything except Gemini + Drive is optional. The manual walks through each.

## Repository layout

| Path | Purpose |
|---|---|
| `src/app/` | Next.js routes (App Router) |
| `src/components/` | UI (server + client components) |
| `src/lib/` | DB client, Drive, Gemini, fallback, extractor, email, settings, crypto, Q&A |
| `src/worker/` | Cron jobs + Telegram bot (separate container) |
| `drizzle/` | SQL migrations + Drizzle journal |
| `docker/` | Dockerfile + docker-compose.yml |
| `tests/` | Vitest unit tests |
| `public/manual.html` | The user manual rendered in the app |
| `scripts/` | Migration + seed scripts |

## Project documentation

| Doc | Read before… |
|---|---|
| [Architecture.md](Architecture.md) | Adding a service or swapping a library |
| [DatabaseSchema.md](DatabaseSchema.md) | Schema / migration changes |
| [DesignSystem.md](DesignSystem.md) | UI changes |
| [modules_and_logic.md](modules_and_logic.md) | Module behaviour, list page, edit page, business logic |
| [CLAUDE.md](CLAUDE.md) | Project conventions (terse, no emojis, surgical changes, doc-first) |
| `public/manual.html` (rendered at `/manual.html`) | End-user instructions: setup, features, troubleshooting, glossary |

## Stack

Next.js 15 (App Router, React 19) · Noto Sans + JetBrains Mono · Tailwind 3.4 · Drizzle ORM + `postgres` · PostgreSQL 16 · grammY · googleapis · `@google/generative-ai` · `openai` (fallback) · nodemailer · node-cron · `pdf-to-png-converter` · zod · pino · vitest.

No Redis. No separate scheduler container. No web auth layer (intended to be reached only over LAN / Tailscale / VPN).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Next.js dev server on port 3010 |
| `npm run build` | Build Next.js + worker |
| `npm start` | Start Next.js production server |
| `npm run worker` | Start the worker (cron + Telegram) |
| `npm run db:generate` | Generate a new Drizzle migration from the schema |
| `npm run db:migrate` | Apply pending Drizzle migrations |
| `npm run db:seed` | Seed ~100 realistic mock documents (truncates first) |
| `npm test` | Run vitest unit tests |

## License

Personal project — no license is set, which means default copyright applies: you can read it, but no rights are granted unless you ask the owner. If you'd like to use this somewhere, open an issue.
