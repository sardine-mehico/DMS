# Architecture

Self-hosted Document Management System for one family. 4 services, single Docker stack. Public traffic never reaches the app — access is via Tailscale.

## Service topology

| Service | Image | Purpose | Ports |
|---|---|---|---|
| `db` | `postgres:16-alpine` | Document + settings storage, tsvector FTS | not exposed; `dms-db` internal |
| `web` | `dms-app` (built locally) | Next.js 15 App Router UI + API routes | host `3010` → container `3000` (local dev). In prod, Tailscale sidecar shares the network namespace and exposes via tailnet only. |
| `worker` | `dms-app` (same image) | node-cron scheduler + grammY Telegram long-poller. Runs `node dist/worker/index.js`. | none |
| `tailscale` | `tailscale/tailscale:latest` | Sidecar for the web service. **Behind compose profile `prod-tailscale`** — not started by default. | n/a (network namespace shared with `web`) |

`web` and `worker` are the same image with different `command`s in compose. The image keeps full `node_modules` (~500 MB) so both Next.js and the worker can run.

## Networking

All non-tailscale containers connect via the default `dms` Docker bridge network (auto-named by compose). The tailscale sidecar uses `network_mode: service:web`, meaning it shares the network namespace of the web container — Tailscale terminates the tailnet connection and the local connection routes to Next.js on `localhost:3000` *inside the namespace*. The host port mapping `3010:3000` is for local development only; in production the tailscale sidecar provides the only inbound path.

## Environment variables

Read from `/opt/stacks/dms/.env` (production) or the project `.env` (dev). All optional unless flagged:

- `POSTGRES_PASSWORD` (required) — DB password.
- `APP_ENCRYPTION_KEY` (required) — 32-byte hex. AES-256-GCM key encrypting SMTP password + per-config AI keys in `ai_configs`.
- `GOOGLE_SERVICE_ACCOUNT_JSON` (single line) — only needed when Drive integration is in use.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_USER_IDS` (comma-sep).
- `TS_AUTHKEY` — only for production with `--profile prod-tailscale`.
- `LOG_LEVEL`, `NODE_ENV`.

## Build / run

```bash
# Local dev (this host)
cd /home/reallybasic/Projects/DMS
cp .env.example .env  # set POSTGRES_PASSWORD + APP_ENCRYPTION_KEY at minimum
docker compose -f docker/docker-compose.yml build
docker compose -f docker/docker-compose.yml up -d db
docker compose -f docker/docker-compose.yml run --rm web npm run db:migrate
docker compose -f docker/docker-compose.yml run --rm web npm run db:seed
docker compose -f docker/docker-compose.yml up -d web worker
# UI at http://localhost:3010
```

```bash
# Production (Sam's VPS)
git clone <repo> /opt/stacks/dms
cd /opt/stacks/dms
# Edit .env, then:
docker compose -f docker/docker-compose.yml --profile prod-tailscale up -d
# UI at http://dms:3000 (tailnet)
```

## Operational caveats

- **No `/opt/stacks/` on this dev host.** Project lives at `/home/reallybasic/Projects/DMS`. Production deploys use the canonical path.
- **Port 3000 conflict.** This host already runs `simplebooks-frontend-1` on 3000, so the web service binds to host `3010` instead. Production via Tailscale doesn't need any host port.
- **Volumes are named Docker volumes** (`dms-pgdata`, `dms-tailscale`). Production should bind-mount to `/srv/docker/dms/{postgres,tailscale}` for backups — flip the volume defs in compose if Sam prefers.
- **Worker degrades gracefully.** Missing Drive / Telegram / SMTP creds → individual jobs log warnings and skip. The worker container stays up.
- **Idempotent re-scans.** `drive_file_id` is unique; reprocessing a file is a no-op.
- **No standalone Next.js build.** Standalone output trims dependencies the worker also needs. Image carries full `node_modules` instead.
- **Reminders go to owner emails.** `settings.owner_emails` is a JSONB map of OWNER name → email. The reminder job derives recipients from a document's `owner[]` array, dedupes, sends one email with all addresses in `To:`.
- **Tailscale sidecar gated by profile.** Without `--profile prod-tailscale`, only `db + web + worker` start. This keeps local dev working without a TS_AUTHKEY.
- **Encryption key rotation:** changing `APP_ENCRYPTION_KEY` will make all encrypted secrets in `settings` unreadable. Re-enter SMTP password + AI keys in the Settings UI after rotating.

## File layout (selected)

```
docker/Dockerfile             multi-stage build (deps → builder → runner)
docker/docker-compose.yml     db, web, worker, tailscale (profile)
src/app/                      Next.js routes
src/components/               UI
src/lib/                      DB, Drive, ai (configs+extract+prompt), extractor, email, settings, crypto, qa
src/lib/ai/                   ai_configs CRUD + generic OpenAI-compat extraction call
src/worker/                   cron jobs + telegram bot
drizzle/                      Hand-rolled migration (0000_init.sql)
scripts/migrate.ts            Runs drizzle migrator
scripts/seed.ts               Inserts 100 realistic docs + settings row
```
