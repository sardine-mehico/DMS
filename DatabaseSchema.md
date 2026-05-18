# Database Schema

PostgreSQL 16. Two tables. No FKs (single-user system).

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
| extraction_provider | text | NULL | `'gemini'` or `'fallback'`. |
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
| primary_provider (`'gemini'`), primary_model (`'gemini-2.5-flash-lite'`) | | no |
| primary_api_key_encrypted | NULL | **yes** |
| fallback_enabled (false), fallback_base_url (`openrouter`), fallback_model (`anthropic/claude-3.5-sonnet`), fallback_trigger_on (`{rate_limit,server_error,timeout}`) | | no |
| fallback_api_key_encrypted | NULL | **yes** |
| default_reminder_days (`{60,14}`), owner_emails (`{}` jsonb), expiring_window_days (60), timezone (`'Australia/Perth'`) | | no |
| drive_inbox_folder_id, drive_processed_folder_id, scan_cron (`'0 6,12,18,22 * * *'`) | | no |
| created_at, updated_at | now() | |

`owner_emails` is a JSONB map `{ "Sam": "sam@x.com", "Sarah": "sarah@x.com", ... }`. Keys MUST be a member of the OWNERS constant in [constants.ts](src/lib/domain/constants.ts).

## Migration

Hand-authored at [drizzle/0000_init.sql](drizzle/0000_init.sql). The Drizzle journal at [drizzle/meta/_journal.json](drizzle/meta/_journal.json) is committed. Future schema changes: regenerate with `npm run db:generate` (requires a live `DATABASE_URL`).

## Conventions

- Dates are ISO `yyyy-mm-dd` in API + DB. `expiry_date` and `document_date` are pure `date` (no timezone). `*_at` timestamps are `timestamptz`.
- Empty strings on dates → `NULL` (handled by server action / API route).
- Amount is `numeric(12,2)` returned as a string from `postgres-js`; helpers convert as needed.
