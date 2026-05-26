# Database Schema

PostgreSQL 16. No FKs (single-user system) except `extraction_corrections.document_id → documents.id` cascade.

## `documents`

| Column | Type | Default | Notes |
|---|---|---|---|
| id | serial PK | | |
| drive_file_id | text | | **UNIQUE.** Source of truth for idempotency. |
| drive_link | text | | `https://drive.google.com/file/d/<id>/view` |
| original_filename | text | | As uploaded by Telegram or Drive client. |
| new_filename | text | | `yyyy-mm-dd-slug.ext` written by extractor. |
| confidence | numeric(3,2) | 0 | AI self-assessment, 0.00–1.00. |
| extracted_text | text | NULL | Full plaintext extraction. |
| extraction_provider | text | NULL | The `ai_configs.name` of the config that produced the row. |
| extraction_model | text | NULL | Model string the extractor used. |
| doc_name | text | | Human-readable label. |
| doc_type | text[] | `{}` | Multi-select: Receipt / Tax Invoice / … / Other. |
| owner | text[] | `{}` | Multi-select: Sam / Sarah / Eli / Mia / Family / Office PC Cleaning. |
| category | text | NULL | One of 10 categories. |
| subcategory | text | NULL | Constrained to chosen category at the UI layer. |
| vendor_issuer | text | NULL | |
| doc_number | text | NULL | Invoice / policy / ref number. |
| amount | numeric(12,2) | NULL | AUD by default. |
| currency | text | `'AUD'` | |
| tags | text[] | `{}` | Free-form keywords. |
| notes | text | NULL | |
| document_date | date | NULL | Primary date printed on the doc. |
| expiry_date | date | NULL | Drives status pill + reminders. |
| upload_date | date | `CURRENT_DATE` | |
| reminder_days | int[] | `{60, 14}` | Days-before-expiry that trigger reminders. |
| created_at | timestamptz | `now()` | |
| edited_at | timestamptz | `now()` | Bumped by every save. |
| processed_at | timestamptz | `now()` | When the worker first inserted the row. |
| expired_at | timestamptz | NULL | Set by `markExpired` job. |
| reminder1_sent_at | timestamptz | NULL | Stamped by first-threshold reminder send. |
| reminder2_sent_at | timestamptz | NULL | Stamped by second-threshold reminder send. |
| search_vector | tsvector GENERATED ALWAYS AS … STORED | | See below. |

### Generated FTS column

```sql
search_vector tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce(doc_name, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(vendor_issuer, '')), 'B') ||
  setweight(to_tsvector('english', coalesce(notes, '')), 'B') ||
  setweight(to_tsvector('english', coalesce(array_to_string(tags, ' '), '')), 'B') ||
  setweight(to_tsvector('english', coalesce(extracted_text, '')), 'C')
) STORED
```

Drizzle expresses this via `customType` + `sql\`…\`` in [schema.ts](src/lib/db/schema.ts).

### Indexes

| Name | Type | Cols | Purpose |
|---|---|---|---|
| `documents_drive_file_id_unique` | UNIQUE | drive_file_id | Idempotency on re-scan. |
| `idx_documents_search` | GIN | search_vector | Full-text search. |
| `idx_documents_expiry` | btree (partial) | expiry_date WHERE NOT NULL | Reminder + status queries. |
| `idx_documents_doc_date` | btree | document_date | Default sort. |
| `idx_documents_tags` | GIN | tags | Tag-array containment. |
| `idx_documents_category` | btree | category | Filter dropdown. |

## `settings`

Single-row table (id=1). Stored as plaintext except secrets which are AES-256-GCM encrypted via [crypto.ts](src/lib/crypto.ts).

| Column | Default | Encrypted? |
|---|---|---|
| smtp_host, smtp_port (465), smtp_secure (true), smtp_user | NULL | no |
| smtp_password_encrypted | NULL | **yes** |
| smtp_from_email, smtp_from_name (`'DMS'`), smtp_reply_to | NULL | no |
| rule_min_cluster_size | 3 | no | Min cluster size for `synthesizeRules` to draft a rule. |
| default_reminder_days (`{60,14}`), owner_emails (`{}` jsonb), expiring_window_days (60), timezone (`'Australia/Perth'`) | | no |
| drive_inbox_folder_id, drive_processed_folder_id, scan_cron (`'0 6,12,18,22 * * *'`) | | no |
| created_at, updated_at | now() | |

> AI provider credentials previously lived on `settings` (`primary_*`, `fallback_*`). They moved to the dedicated `ai_configs` table in migration 0003.

`owner_emails` is a JSONB map `{ "Sam": "sam@x.com", "Sarah": "sarah@x.com", ... }`. Keys MUST be a member of the OWNERS constant in [constants.ts](src/lib/domain/constants.ts).

## `ai_configs`

Ordered list of OpenAI-compatible model configurations used by the extractor. The worker walks rows in `(is_primary DESC, sort_order ASC)` order, skipping `enabled = false` or key-less rows, falling through to the next on error or low confidence.

| Column | Type | Default | Notes |
|---|---|---|---|
| id | serial PK | | |
| name | text | | Display label (e.g. "Google Gemini — officecleaners2009"). |
| model | text | | Provider-specific model id (e.g. `gemini-2.5-flash-lite`, `deepseek-v3-0324`). |
| api_base_url | text | | OpenAI-compatible base URL (must end in `/v1` or `/v1beta/openai/` etc.). |
| api_key_encrypted | text | NULL | AES-256-GCM encrypted via [crypto.ts](src/lib/crypto.ts). |
| rpm | integer | 15 | Soft per-config throttle — extractor sleeps `60000/rpm` ms between successive calls to the same config. |
| enabled | boolean | true | Skipped from the chain when false. |
| is_primary | boolean | false | Exactly one row may have `true` (enforced by partial unique index `ai_configs_one_primary`). |
| sort_order | integer | 0 | Position in the chain among non-primary rows. |
| created_at, updated_at | timestamptz | now() | |

## `extraction_rules`

User- or AI-proposed prose rules merged into the system prompt of every extraction.

| Column | Type | Default | Notes |
|---|---|---|---|
| id | serial PK | | |
| prose | text | | One-sentence English rule. |
| status | text | `'active'` | `'active'` / `'pending'` (awaiting user approval) / `'rejected'`. |
| source | text | `'user'` | `'user'` or `'ai'` (proposed by `synthesizeRules`). |
| created_at, updated_at | timestamptz | now() | |

## `extraction_corrections`

Diff between AI's first guess and the user's final value, captured when **Mark Processed** is clicked.

| Column | Type | Default | Notes |
|---|---|---|---|
| id | serial PK | | |
| document_id | integer | | FK → `documents.id` ON DELETE CASCADE. |
| ai_extraction | jsonb | | What the AI returned. |
| user_extraction | jsonb | | What the user saved. |
| fields_changed | text[] | `{}` | Names of changed fields — used by `synthesizeRules` for clustering. |
| processed_at | timestamptz | now() | When the diff was frozen. |
| synthesized_at | timestamptz | NULL | Set when `synthesizeRules` consumes the row. |

## `telegram_overrides`

Pending overrides parsed from Telegram message captions, applied AFTER AI extraction on the next scan.

| Column | Type | Notes |
|---|---|---|
| drive_file_id | text PK | |
| overrides | jsonb | Map of field→value. |
| created_at | timestamptz | |

## Migration

Hand-authored at [drizzle/0000_init.sql](drizzle/0000_init.sql). The Drizzle journal at [drizzle/meta/_journal.json](drizzle/meta/_journal.json) is committed. Future schema changes: regenerate with `npm run db:generate` (requires a live `DATABASE_URL`).

## Conventions

- Dates are ISO `yyyy-mm-dd` in API + DB. `expiry_date` and `document_date` are pure `date` (no timezone). `*_at` timestamps are `timestamptz`.
- Empty strings on dates → `NULL` (handled by server action / API route).
- Amount is `numeric(12,2)` returned as a string from `postgres-js`; helpers convert as needed.
