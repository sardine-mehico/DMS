# Modules & Logic

Two user-facing modules: **Documents** (list + edit) and **Settings**. Plus background workers (scan, reminders, expiry marking) and a Telegram bot ingestion path.

---

## Documents

### Fields (required marked ✱)

| Field | Type | Required | Source on create |
|---|---|---|---|
| doc_name ✱ | string | yes | AI extraction |
| doc_type | string[] | no | AI extraction (multi-select) |
| owner | string[] | no | AI extraction (multi-select, constrained to OWNERS constant) |
| category | enum (10) | no | AI extraction |
| subcategory | string | no | AI extraction (UI constrains to CATEGORIES[category]) |
| vendor_issuer | string | no | AI extraction |
| doc_number | string | no | AI extraction |
| amount | numeric | no | AI extraction |
| currency | string | no | defaults to `AUD` |
| tags | string[] | no | AI extraction |
| notes | string | no | user-only |
| document_date ✱ (logically) | date | no — but seed always supplies | AI extraction; fallback = upload day |
| expiry_date | date | no | AI extraction (only when applicable) |
| reminder_days | int[] | no | defaults to `settings.default_reminder_days` |
| confidence | numeric | yes | AI extraction |

### List page (`/documents`)

- **Default sort:** `document_date DESC`.
- **Columns** (in order): Document Name (+ low-conf flag) · Type · Owner/User · Classification (category + subcategory) · Doc Date · Status pill · Confidence (% + bar) · Tags · Action (View button → opens Drive link).
- **Filters:** search (name, vendor, tags, filename, extracted_text), Type (multi), Owner (multi), Category (multi), Status (current/expiring/expired/none). All filtering and sorting is **server-side**: state lives in `searchParams` (`?q=…&type=…&owner=…&cat=…&status=…&sort=…&dir=…&page=…&inbox=1`) and the page component runs two parallel SQL queries — `SELECT … LIMIT 150 OFFSET …` and `SELECT COUNT(*)` — sharing the same WHERE. Changing any filter resets `page` to 1; bookmarking the URL preserves all state. If the user lands on `?page=N` past the new last page (e.g. records were deleted), the server redirects to the last valid page.
- **Pagination:** 150 rows per page (`PAGE_SIZE` in [src/lib/domain/listFilters.ts](src/lib/domain/listFilters.ts)). Controls render at the bottom-right as `[← Prev] [1] [2] [3] … [N] [Next →]` (Next.js `<Link prefetch>`); Prev/Next are disabled on first/last page. The "Showing X–Y of TOTAL" indicator sits in the filter bar.
- **Sortable headers:** Document Name, Type (by `doc_type[1]`), Owner/User (by `owner[1]`), Classification (by category), Doc Date, Status (by expiry_date), Confidence. Inactive sortable headers show a dimmed stacked up/down arrow (`sort` icon); the active column swaps to `sortUp` or `sortDown` coloured `var(--primary)`. Type/Owner are arrays in Postgres — the sort uses `COALESCE(col[1], '')` so the displayed left-most value drives the order. Each click navigates to a new URL with `sort=` + `dir=`; toggling the active column reverses direction.
- **Row click:** opens the edit page for that document. The View button stops propagation and opens the Drive source file in a new tab.
- **Filtering happens client-side** over the full page payload (~100 rows; if scale grows, push to API).
- **Status pill rules:**
  - `expiry_date IS NULL` → "No expiry"
  - `daysUntil(expiry_date) < 0` → "Expired · {N}d" (danger)
  - `0 ≤ daysUntil ≤ 60` → "Expires · {N}d" (warning, pulsing dot)
  - otherwise → "Valid · {N}d" (success)
- **Low confidence flag:** confidence < 0.80 shows a red alert circle next to the doc name.
- **Mobile (<768px):** Cards instead of rows, FilterSheet bottom-sheet, sidebar drawer.

### Edit page (`/documents/[id]`)

Five sections, top to bottom:

1. **Document** — doc_name, vendor_issuer (autosuggest from past vendors), doc_number, amount, document_date.
2. **Categorisation** — doc_type (multi), owner/user (multi), category, subcategory (filtered by category), tags (chip input with autosuggest from past tags).
3. **Expiry & reminders** — expiry_date, reminder_days (comma-separated input). Inline read-only preview: `"Reminders will be sent to: <emails derived from owners via settings.owner_emails>"`. Owners with no email mapping show a red "no email set" hint.
4. **Notes** — free-text.
5. **Extracted text** — collapsible `<details>` showing raw AI output + confidence %.

Right column (desktop) / below form (mobile): SourceFilePanel + AuditTrail.

**Footer buttons** (left-to-right): `Delete` | `Cancel` · `Save (keep in inbox)` | `Mark Processed` (green, separated by a vertical divider). The "Mark Processed" button appears only when `reviewed_at IS NULL` (i.e. the document is in the inbox). Save shows as "Save" rather than "Save (keep in inbox)" when the doc has already been processed.

**Server actions:**
- `updateDocument(id, patch)` — validates with Zod → updates `documents`, bumps `edited_at = NOW()`.
- `markProcessed(id, patch)` — same updates, plus `reviewed_at = NOW()` and, if `ai_initial_extraction IS NOT NULL`, inserts a row into `extraction_corrections` capturing the diff between AI's first guess and the user's final values. Redirects to `/documents?inbox=1`.
- `deleteDocument(id)` — removes the row and redirects to `/documents`.

### Inbox

The inbox is a filter on `documents.reviewed_at IS NULL`, not a separate table. New documents (from Drive scan or Telegram upload) land with `reviewed_at = NULL` and an `ai_initial_extraction` snapshot of what the AI emitted. Clicking **Mark Processed** sets `reviewed_at`, freezes the diff into `extraction_corrections`, and the row leaves the inbox. The sidebar tab "Inbox Queue" shows the unreviewed count as a warning-coloured badge when > 0.

### Extraction rules

Plain-English rules in `extraction_rules` are injected into the system prompt of every extraction call (top 50 active rules + a single rolling `settings.lessons_digest` summary). Rules are CRUD'd under Settings → Rules tab. AI-proposed rules land with `status='pending'` and require user approval (Approve → `active`, Reject → `rejected`) before they affect future extractions. The "Synthesize from corrections" button runs `synthesizeRules`, which:

1. Reads the next batch of up to 50 unsynthesized `extraction_corrections`.
2. Buckets each correction by `(field_changed, normalised user value)`. Buckets smaller than `settings.rule_min_cluster_size` (default 3) are skipped; their corrections stay unsynthesised and can join a future cluster.
3. Sends only the corrections from eligible clusters to the **primary** AI config (`listEnabledChain()[0]`), asks for up to 10 generalised rules + a fresh 150-word `lessons_digest`. Returns `json_object`.
4. Inserts new rules as `status='pending'`, marks the consumed correction rows `synthesized_at = NOW()`, and writes the digest into `settings.lessons_digest`.

### Status / colour invariants

- The `daysUntil`, `statusOf`, and `confColor` helpers live in [src/lib/domain/helpers.ts](src/lib/domain/helpers.ts) and are the single source of truth. Don't reimplement these inline.

---

## Settings

Single-row `settings` table + a separate `ai_configs` table. Settings page tabs:

1. **SMTP / Email** — host, port, secure, user, password (encrypted at rest), from email, from name, reply-to. "Send test email" button sends a one-line message to a chosen address.
2. **AI Setup** — ordered list of OpenAI-compatible providers. See [AI Setup](#ai-setup) below.
3. **Reminder defaults** — `default_reminder_days`, **owner_emails** (one input per OWNER constant), expiring window, timezone.
4. **Pipeline** — Drive Inbox folder ID, Drive Processed folder ID, scan cron expression, "Run scan now" button.
5. **Taxonomy / Rules / Telegram** — existing cards, unchanged.

Each card has its own Save button — saves only that card's fields.

### AI Setup

Replaces the old single-primary / single-fallback pair with an ordered list of `ai_configs` rows. Each row is one OpenAI-compatible provider (Gemini via `…/v1beta/openai/`, OpenRouter, llm7.io, Ollama, ai21, Alibaba DashScope, etc.). Per row:

- **Enable toggle** — pulled from the chain when off; `DISABLED` badge shown.
- **Name, Model, API Base URL, API Key, Requests-per-minute** — model is the provider-specific id string; rpm enforces a soft delay (`60000/rpm` ms between successive calls to *that* config) — see `softThrottle` in [src/lib/extractor.ts](src/lib/extractor.ts).
- **Up / Down arrows** — re-order within the chain (changes `sort_order`).
- **Set Primary** — promotes this row to `is_primary = true`; the previous primary becomes a regular chain member. Exactly one primary is enforced via a partial unique index `ai_configs_one_primary`.
- **Trash** — deletes the row. If the deleted row was primary, the next enabled row inherits primary.
- **Test** — `POST /api/ai-configs/test` issues a 1-token `json_object` chat request to verify the endpoint + key + model, reports latency or error.
- **Save** — `PATCH /api/ai-configs/:id`. API key field is write-only; leave blank to keep the existing encrypted key.

Below the card stack: **+ Add AI Configuration** (dashed card that expands an inline draft form), and a **Rule drafting** card with `Minimum cluster size to draft a rule (1–50)` — wired to `settings.rule_min_cluster_size`, consumed by `synthesizeRules` (see below).

The chain is loaded by `listEnabledChain()` in [src/lib/ai/configs.ts](src/lib/ai/configs.ts), ordered `(is_primary DESC, sort_order ASC, id ASC)`, filtering out rows that are disabled or have no API key.

---

## Worker

### Scan job (default cron `0 6,12,18,22 * * *`)

1. `listInboxFiles(settings.drive_inbox_folder_id)` — Google Drive.
2. For each file: skip if `drive_file_id` already exists in DB; otherwise download → `extract(buffer, mimeType)` → rename + move to processed folder → insert row.
3. Filename rule: `${document_date || today}-${suggested_filename_slug || slug(doc_name)}.${ext}`.

### Reminder job (cron `0 8 * * *`)

1. Marks newly-expired docs (`UPDATE … SET expired_at = NOW() WHERE expiry_date < CURRENT_DATE AND expired_at IS NULL`).
2. Selects docs with `expiry_date >= CURRENT_DATE AND reminder_days <> '{}'`.
3. For each, compute `decideReminder(reminder_days, days_until, sent1, sent2)`:
   - Sort thresholds descending. First reminder fires when `days_until ≤ thresholds[0]`. Second fires when `days_until ≤ thresholds[1]` and the first has already been sent.
4. Derive recipients = `unique(owners.map(o → owner_emails[o]).filter(notEmpty))`.
5. Send email with all recipients on `To:` (nodemailer). Stamp `reminder{1|2}_sent_at = NOW()`.
6. Skip silently if owner has no email mapped. Skip with warning if document has no resolvable recipients.

### Telegram bot

- Long-poll only (no webhook).
- `TELEGRAM_ALLOWED_USER_IDS` is a comma-separated allowlist. Empty → bot rejects everyone (defensive).
- On `message:document` and `message:photo`: download via Telegram getFile, upload to `settings.drive_inbox_folder_id`. The next scan picks it up. If the message has a caption, it's parsed as `key: value` pairs (supported keys: `user`/`owner`, `category`, `subcategory`, `tags`, `doc_type`, `vendor`, `notes` — multi-value fields split on `/` or `;`) and stored in `telegram_overrides` keyed by the Drive file id. The scan job applies these overrides AFTER Gemini's extraction, so manual overrides always win. The bot replies with what was applied and what was ignored (e.g. unknown owner).
- On `message:text`:
  - `add rule: <prose>` → inserts an `extraction_rules` row with `status='active', source='user'` (instantly affects future extractions).
  - anything else → calls `answerQuestion()` ([src/lib/qa.ts](src/lib/qa.ts)) which uses Gemini function-calling to translate the question into a `search_documents` call against Postgres and replies with the top match's name, date, and Drive link plus a list of secondary matches.

---

## Extraction orchestration

`extract()` in [src/lib/extractor.ts](src/lib/extractor.ts):

1. Load `listEnabledChain()` — `ai_configs` rows where `enabled = true` AND a key is stored, ordered `(is_primary DESC, sort_order ASC)`. If empty, throw — user must configure at least one entry in Settings → AI Setup.
2. For each config in order:
   - **Soft-throttle**: `await sleep(max(0, lastCallAt[id] + 60000/rpm - now))` then stamp `lastCallAt[id]`.
   - **Call** `runExtraction()` (single OpenAI-compatible chat completion with `response_format: json_object` and image content blocks). PDFs are rasterised to PNGs via `pdf-to-png-converter` before sending; image mime types are inlined as base64; other mime types are sent as text (truncated to 200 KB).
   - **Low-confidence gate**: if `data.confidence < 0.6` and this is not the last config in the chain, fall through to the next config.
   - **Error gate**: any thrown error is logged with `classifyError()` (`rate_limit | server_error | timeout | safety_block | error`) and the chain advances.
3. Return the first acceptable result, stamping the row's `extraction_provider` with the config's `name`.
4. If every config fails, throw with the last error message.

Test coverage: see `tests/extractor.test.ts` for `classifyError`, `tests/reminders.test.ts` for `decideReminder`.

---

## Owner email semantics (critical)

The reminder system is the only consumer of `settings.owner_emails`. Rules:

- It is a map of OWNER name (must be a valid member of `OWNERS`) to email address (possibly empty string).
- For a document with `owner = ["Sam", "Sarah"]`, the reminder goes to `[owner_emails.Sam, owner_emails.Sarah]`, deduped, empty strings filtered.
- For `owner = ["Family"]`, only `owner_emails.Family` is consulted — there's no automatic expansion to "members of Family". If Sam wants the whole household, he sets `Family` to a family list address.
- Empty `owner` array OR no resolvable emails OR no `reminder_days` → no reminder sent.
