# Rules, Inbox flow, and Learning loop — Implementation Plan

**Goal:** Turn document extraction from a one-shot Gemini call into a feedback loop. User writes flexible prose rules that bias extraction; new documents land in an inbox; user reviews and clicks **Mark Processed** to confirm; the diff between AI's first guess and the user's final values is captured and periodically synthesized by Gemini into *suggested* rules that the user approves before they affect future extractions.

**Architecture:**
- Three schema additions: `documents.reviewed_at`, `documents.ai_initial_extraction`, new `extraction_rules` table, new `extraction_corrections` table.
- `extract()` reads active rules and a static "lessons digest" (refreshed by the synthesis job), injects them as Gemini's system instruction.
- Edit page gets a third button (`Mark Processed`, green, separated). Existing Save becomes `Save (keep in inbox)`. Clicking Mark Processed = save + set `reviewed_at` + snapshot corrections.
- Synthesis is async (manual trigger button under Settings, optional cron later). User approves/rejects suggested rules before they become active.

**Tech stack:** Drizzle + Postgres for schema, Next.js server actions for state changes, Gemini for synthesis (re-uses the configured provider in Settings), existing patterns from [extractor.ts](src/lib/extractor.ts) and [DocumentForm.tsx](src/components/EditView/DocumentForm.tsx).

**Staging:** Phase 1 (rules + inbox + rules-applied extraction) lands first as one deployable unit. Phase 2 (corrections capture + synthesis + approval UI) ships after Phase 1 has been used long enough to produce a meaningful corrections corpus. Phase 3 (Telegram extensions + subcategory constraint) sits on top of Phase 1 — it depends on the `extraction_rules` table.

---

## Phase 1 — Rules + Inbox

### Task 1: Schema migration

**Files:**
- Modify: [src/lib/db/schema.ts](src/lib/db/schema.ts) — add three things.
- Create: `drizzle/<next-number>_rules_and_inbox.sql` via `npm run db:generate`.

**Changes to schema.ts:**

```ts
// inside documents table, after `notes`:
ai_initial_extraction: jsonb("ai_initial_extraction"),
reviewed_at: timestamp("reviewed_at", { withTimezone: true }),

// new table, after documents:
export const extractionRules = pgTable("extraction_rules", {
  id: serial("id").primaryKey(),
  prose: text("prose").notNull(),
  status: text("status").notNull().default("active"), // 'active' | 'pending' | 'rejected'
  source: text("source").notNull().default("user"),    // 'user' | 'ai'
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export type ExtractionRule = typeof extractionRules.$inferSelect;
```

**Steps:**
- [ ] Edit schema.ts as above.
- [ ] Run `npm run db:generate` (or `docker compose -f docker/docker-compose.yml run --rm web npm run db:generate`).
- [ ] Run migration via `docker compose --env-file .env -f docker/docker-compose.yml run --rm web npm run db:migrate`.
- [ ] Backfill: for the 99 existing rows, leave `reviewed_at = upload_date` (treat all existing docs as already processed so they don't flood the new inbox). Add a one-liner UPDATE in the migration or run manually.

### Task 2: Rules UI under Settings

**Files:**
- Create: `src/components/Settings/RulesCard.tsx` — list, add, delete user rules.
- Create: `src/app/api/rules/route.ts` — GET (list), POST (create), DELETE (by id).
- Modify: [src/components/Settings/SettingsForm.tsx](src/components/Settings/SettingsForm.tsx) — render `<RulesCard />` between Reminder defaults and Pipeline.

**Card behaviour:**
- Lists all `status='active'` rules (both user-written and AI-approved).
- Single text input: "Add a rule (e.g. 'any payslip from Coles → owner Sam')" + Add button.
- Each rule row has a small × icon to delete.
- A separate sub-section appears in Phase 2 for pending AI suggestions.

### Task 3: Inbox state — list page filter

**Files:**
- Modify: [src/app/documents/page.tsx](src/app/documents/page.tsx) — read `searchParams.inbox`, filter `where reviewed_at IS NULL` when `inbox=1`.
- Modify: [src/components/Sidebar.tsx](src/components/Sidebar.tsx) — add badge count for inbox (count of unreviewed docs).
- Modify: [src/components/ListView/ListView.tsx](src/components/ListView/ListView.tsx) — header subtitle should say "X items in inbox" when filtered, and the page title should change to "Inbox" not "Documents" when `inbox=1`.

Inbox docs already get visually flagged via the existing low-confidence alert — no new badge needed in the row itself, but consider a subtle eyebrow "Unreviewed" or "Inbox" on the row in `?inbox=1` view. Skip for now; add only if scanning is hard.

### Task 4: Edit page — three buttons

**Files:**
- Modify: [src/components/EditView/DocumentForm.tsx](src/components/EditView/DocumentForm.tsx) — change footer; add Mark Processed handler.
- Modify: [src/app/documents/\[id\]/actions.ts](src/app/documents/[id]/actions.ts) — add `markProcessed(id, patch)` server action.

**Footer layout:**

```
[ Delete ]                                          [ Cancel ] [ Save (keep in inbox) ]   |   [ Mark Processed ]
```

- Delete stays on the left (unchanged).
- Cancel + Save group on the right (Save renamed to **"Save (keep in inbox)"**).
- A vertical divider (`border-l`) + 12px gap, then **Mark Processed** in green (`bg-[var(--success)] text-white`) per user's "separated" spec.
- When `doc.reviewed_at` is already set: hide Mark Processed (already processed); keep Save reading **"Save"** without the inbox suffix.

**`markProcessed` action:** runs the same validation as `updateDocument`, applies the patch, then sets `reviewed_at = NOW()`. Returns void. In Phase 2 this is also where the corrections row gets inserted.

### Task 5: Wire rules into `extract()`

**Files:**
- Modify: [src/lib/extractor.ts](src/lib/extractor.ts) — fetch active rules + (Phase 2) lessons digest, prepend to system instruction.
- Modify: [src/worker/jobs/scanInbox.ts](src/worker/jobs/scanInbox.ts) — when inserting a row, write the AI's structured response to `ai_initial_extraction` (immutable snapshot).
- Modify: [src/app/api/upload/route.ts](src/app/api/upload/route.ts) — same as scanInbox: snapshot AI result into `ai_initial_extraction`.

**`extract()` prompt augmentation:**

```ts
const activeRules = await db
  .select({ prose: extractionRules.prose })
  .from(extractionRules)
  .where(eq(extractionRules.status, "active"))
  .limit(50);

const rulesBlock = activeRules.length
  ? `\n\nUser-defined rules (apply when matching):\n${activeRules.map((r, i) => `${i + 1}. ${r.prose}`).join("\n")}`
  : "";

// Phase 2 adds: const lessons = settings.lessons_digest ?? ""; rulesBlock + lessons
```

Prepend `rulesBlock` to the existing Gemini system prompt. Same for the fallback path.

### Task 6: Doc updates

Update each of the four sibling docs:
- [modules_and_logic.md](modules_and_logic.md) — Documents section: new fields, new inbox flow, the three buttons.
- [DatabaseSchema.md](DatabaseSchema.md) — new columns + `extraction_rules` table.
- [Architecture.md](Architecture.md) — extract() prompt now reads rules; new API route.
- [DesignSystem.md](DesignSystem.md) — green Mark Processed button (`bg-[var(--success)]`) is a new pattern; document it.

### Task 7: Verification (Phase 1)

1. `npm run test` — existing tests must still pass (no UI tests yet; helpers/extractor tests should remain green).
2. Rebuild web container; restart.
3. Add a rule via Settings → "any document from Coles → owner Sam".
4. Upload a Coles invoice via UI → wait for scan → confirm doc lands in inbox (`?inbox=1`) with `owner=['Sam']`.
5. Open the doc, change category, click `Save (keep in inbox)` → confirm row updated but still in inbox.
6. Click `Mark Processed` → confirm row leaves inbox (`reviewed_at` set, no longer in `?inbox=1`).
7. Spot-check: existing 99 docs are NOT in the inbox (because backfill set their `reviewed_at`).
8. Spot-check at 375px (mobile): the three buttons stack reasonably.

---

## Phase 2 — Learning loop

### Task 8: Corrections table

**Files:**
- Modify: [src/lib/db/schema.ts](src/lib/db/schema.ts):

```ts
export const extractionCorrections = pgTable("extraction_corrections", {
  id: serial("id").primaryKey(),
  document_id: integer("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  ai_extraction: jsonb("ai_extraction").notNull(),
  user_extraction: jsonb("user_extraction").notNull(),
  fields_changed: text("fields_changed").array().notNull().default(sql`'{}'::text[]`),
  processed_at: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  synthesized_at: timestamp("synthesized_at", { withTimezone: true }),
});
```

- Generate + run migration.

### Task 9: Capture correction on Mark Processed

**Files:**
- Modify: [src/app/documents/\[id\]/actions.ts](src/app/documents/[id]/actions.ts) — in `markProcessed`, after the UPDATE, insert a row into `extraction_corrections`:
  - `ai_extraction` = `doc.ai_initial_extraction` (snapshot).
  - `user_extraction` = the just-applied patch (or the final row state, projected to the same keys as `ai_initial_extraction`).
  - `fields_changed` = keys where ai_value !== user_value (excluding nullish-equal cases).

Add a tiny helper: `src/lib/domain/diff.ts` exporting `diffExtraction(ai, user): { fields_changed: string[] }`. Unit test in `tests/diff.test.ts` covering: identical → empty; one field differs; array order differs but contents equal → not a change; nullable comparisons.

### Task 10: Synthesis job — propose new rules

**Files:**
- Create: `src/worker/jobs/synthesizeRules.ts` — fetches `extraction_corrections WHERE synthesized_at IS NULL` (limit recent 50), batches them, calls Gemini with the prompt:

  > Look at these diffs between AI's first guess and the user's final correction for documents. Propose up to N prose rules (English sentences) that would prevent the AI from making the same mistakes next time. Output JSON: `{rules: [{prose: string, suggested_for: string[] (correction ids)}]}`.

  Inserts each proposed rule into `extraction_rules` with `status='pending'`, `source='ai'`. Marks the consumed corrections with `synthesized_at = NOW()`.

- Create: `src/app/api/synthesize-rules/route.ts` — POST endpoint that triggers the job manually.

- Modify: `src/components/Settings/RulesCard.tsx` — add a "Synthesize from corrections" button + a pending-rules sub-section with Approve / Reject buttons per row.
  - Approve → set `status='active'`.
  - Reject → set `status='rejected'`.

### Task 11: Lessons digest (rolling summary)

A digest of common past mistakes that's small enough to inject every extract() call without per-call token cost growth.

**Files:**
- Modify: `src/worker/jobs/synthesizeRules.ts` — at the end of each synthesis pass, ask Gemini for a 200-word "lessons digest" summarizing patterns across the entire `extraction_corrections` table. Write it into `settings.lessons_digest` (new settings column).
- Modify: [src/lib/db/schema.ts](src/lib/db/schema.ts) — add `lessons_digest text` to `settings`.
- Modify: [src/lib/extractor.ts](src/lib/extractor.ts) — include digest in the prompt after `rulesBlock`.

This makes the per-call prompt size O(1) instead of O(corrections), capped at ~250 words for rules + digest combined.

### Task 12: Verification (Phase 2)

1. With at least 10 corrections captured (you may need to manually correct + Mark Processed a few seeded docs), click **Synthesize from corrections**.
2. Confirm pending rules appear under Settings → Extraction rules.
3. Approve one; confirm it moves to active and the next upload reflects the new rule.
4. Confirm `extraction_corrections.synthesized_at` is set for the consumed rows.
5. Confirm `settings.lessons_digest` is populated and shows up in a debug log of the next `extract()` call.

---

## Phase 3 — Telegram extensions + subcategory constraint

Adds three Telegram features and one prompt-correctness fix. Depends on Phase 1's `extraction_rules` table.

### Task 13: Plumb caption metadata through Drive → scan → extract

**Files:**
- Modify [src/worker/telegram.ts](src/worker/telegram.ts) — read `ctx.message.caption` on `message:document` and `message:photo`, parse with `parseOverrides`, persist into a new `telegram_overrides` table keyed by `drive_file_id`.
- Modify [src/lib/db/schema.ts](src/lib/db/schema.ts) — add `telegram_overrides(drive_file_id text primary key, overrides jsonb, created_at timestamptz default now())`.
- Modify [src/worker/jobs/scanInbox.ts](src/worker/jobs/scanInbox.ts) — after `extract()`, look up matching override by `drive_file_id` and apply it as the final layer (caption overrides > Gemini extraction). Delete the override row after applying.
- Create `src/lib/domain/telegramOverrides.ts` with `parseOverrides(caption: string)` and `applyOverrides(extracted, overrides)`. Unit test in `tests/telegramOverrides.test.ts`.

**Caption grammar:** comma-separated `key: value` pairs. Supported keys: `user`/`owner`, `category`, `subcategory`, `tags`, `doc_type`, `vendor`, `notes`. Multi-value fields split on `/` or `;`. Unknown keys ignored (logged).

Examples:
- `user: Sam` → `{ owner: ["Sam"] }`
- `category: Vehicle, subcategory: Honda CRV, tags: service/dealer` → `{ category: "Vehicle", subcategory: "Honda CRV", tags: ["service","dealer"] }`

**Validation:** `owner` must be in `OWNERS`; `category` in `CATEGORY_NAMES`; subcategory in `CATEGORIES[category]`. Invalid values dropped silently and reported back via bot reply.

### Task 14: `add rule:` text command

**Files:**
- Modify [src/worker/telegram.ts](src/worker/telegram.ts) — add `bot.on("message:text", ...)`. If text matches `/^add rule:\s*(.+)/i`, insert into `extraction_rules` with `status='active'`, `source='user'`. Reply with new rule id. Otherwise, fall through to Task 15.

### Task 15: Q&A via Gemini function-calling

**Files:**
- Create `src/lib/qa.ts` — exports `answerQuestion(question)`. Builds a `search_documents` function declaration (`query`, `category`, `subcategory`, `owner[]`, `vendor`, `date_from`, `date_to`, `limit` default 5), calls Gemini with the question + tool, executes the emitted SQL via Drizzle on `documents`, formats reply: top match's `doc_name`, `document_date`, `drive_link`, plus "N other matches" if more.
- Modify [src/worker/telegram.ts](src/worker/telegram.ts) — non-rule text → `answerQuestion` → formatted reply.
- Reuse the Gemini provider config from `getSettings()`.

**Scope:** searches all documents (processed and inbox). Allowlist (`TELEGRAM_ALLOWED_USER_IDS`) already bounds usage.

### Task 16: Constrain subcategory output in the Gemini prompt

**Files:**
- Modify [src/lib/gemini.ts](src/lib/gemini.ts) — build a string from `CATEGORIES` like `Identity (Passport, Birth Certificate, …) | Financial (Tax Return, …) | …` and inject after the "Categories: …" line in `EXTRACTION_PROMPT`. Change schema's `subcategory` description to `"Must be one of the subcategories for the chosen category. See list in prompt."`
- Modify [src/lib/fallback.ts](src/lib/fallback.ts) — same prompt change.

### Task 17: Replace Vehicle subcategories with vehicle models

**User decision:** Vehicle subcategory = vehicle model (Honda CRV, Toyota Yaris, …). Functional distinction (Licence renewal vs Service vs Insurance) lives in `doc_type`, no second axis needed.

**Files:**
- Modify [src/lib/domain/constants.ts](src/lib/domain/constants.ts) — replace `Vehicle: ["Registration", "Service", "Insurance", "Toll Account"]` with `Vehicle: [/* user-supplied list of models */]`.

After Task 16 ships, Gemini auto-picks the model when it appears on the document (rego renewal, service invoice from dealer). For documents that only show a plate, a rule bridges plate → model (`add rule: any document with plate 1CMF 123 → subcategory: Honda CRV`). Existing seed rows with `subcategory='Registration'` will show stale values until manually re-edited.

**Open input at execution time:** the actual list of vehicle models to seed `CATEGORIES.Vehicle` with.

### Task 18: Phase 3 verification

1. **Caption overrides (13):** send image with caption `user: Sam, tags: test` → row has `owner=['Sam']` and tags include `'test'`. Invalid caption `user: Bob` → row keeps Gemini's owner; bot reply mentions ignored override.
2. **Add rule (14):** send `add rule: any payslip from Coles → owner Office PC Cleaning` → row in `extraction_rules`, `source='user'`, `status='active'`.
3. **Q&A (15):** send `last honda crv service` → reply contains doc name + drive link. Send `nothing` → "No matches" without crashing.
4. **Subcategory constraint (16):** upload vehicle service invoice → `subcategory` is one of CATEGORIES.Vehicle members.
5. **New tests:** `telegramOverrides.test.ts`, `qa.test.ts` (mocked Gemini, verifies SQL composition).

---

## Design decisions confirmed by user (kept here for the executor)

- Learned rules require **explicit approval** (no auto-apply).
- Rule budget for prompt injection: top 50 active rules + 10 most-relevant past correction examples. The "top" / "most relevant" can start as "most recent"; smarter ranking (similarity vs current document) is a future optimization.
- Inbox = `reviewed_at IS NULL`; doc stays in `documents` table.
- Capture-and-learn only fires on **Mark Processed**, never on plain Save.

## Out of scope (intentionally, for follow-up)

- Re-running extraction on existing processed docs after a rule change. (Could be a "Re-extract" button per record, but the user has previously deferred all rescan work — keep it out unless they revisit.)
- Per-rule scope conditions (e.g., "only apply to PDFs"). Start with free prose; add structure only if Gemini compliance drops.
- Automatic cron schedule for the synthesis job. Start with the manual button; add cron if Sam wants it after observing volume.
