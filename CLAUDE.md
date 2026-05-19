# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

### Project docs you must read before changing things

Four sibling docs sit alongside this file. Read the relevant one **before** the change, and update it **after**. The user expects this and audits.

| Doc | Read before… | Update when… |
|---|---|---|
| [modules_and_logic.md](modules_and_logic.md) | Touching any module's data model, list page, edit page, or business logic. Documents per-module fields (with required flags), list columns + filters + default sort, edit page row layout, non-obvious behaviour. | Behaviour or structure of any module changes. |
| [DatabaseSchema.md](DatabaseSchema.md) | Adding/renaming columns, tables, FKs, or enums. Documents every Prisma model, defaults, FK cascade rules. | Anything in `backend/prisma/schema.prisma` changes. |
| [Architecture.md](Architecture.md) | Adding a service, swapping a library, changing build/deploy. Documents the full stack per service, env vars, networking, build/run commands, operational caveats. | Stack or service topology changes. |
| [DesignSystem.md](DesignSystem.md) | Any UI change. Documents palette, radii, fonts, list-table sorting/pagination/filter rules, sidebar tokens, motion. | Tokens / patterns introduced or modified. |

## Project rules (from prior CLAUDE.md, retained)

### Coding
1. **Think before coding.** State assumptions explicitly. Push back when a simpler approach exists.
2. **Simplicity first.** Minimum code that solves the problem. No speculative abstractions.
3. **Surgical changes.** Touch only what you must. Don't improve adjacent code or refactor what isn't broken.
4. **Goal-driven.** Define success criteria. Loop until verified.

### Tone
- No preamble. No filler ("Great question!", "I'll help you..."). Do the thing.
- When you don't know, say "I don't know" and stop.
- No emojis anywhere — code, comments, commits, chat.
- Concise. One-line answers stay one line.

### UI changes
- Refer to `DesignSystem.md` and existing patterns before building any UI.
- Match existing list/edit/modal patterns. Don't introduce new design tokens or layouts without asking.

### After changes
- Rebuild and verify the change is visible. If a Docker service is affected, restart it. The frontend rebuild takes ~30s; the backend ~60s including Prisma client regen.
- Test changes in the browser at the relevant viewport (desktop 1440, mobile 375 — both supported).
- **Screenshots go in `screenshots/`** — never the project root. The folder is gitignored. Save Playwright captures with relative paths like `screenshots/whatever.png`.
- Don't screenshot every change. Reserve screenshots for new components, layout changes, palette/icon swaps, or anything where rendered output can drift from intent. For trivial text/label edits, the diff is enough.

## Github Access
GitHub credentials live in `.env` (gitignored) as `GITHUB_USERNAME` and `GITHUB_TOKEN`. Source `.env` and use those vars when performing any GitHub or ghcr.io operation. Never write the token into a tracked file.
