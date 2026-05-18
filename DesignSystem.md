# Design System

Source of truth for the UI: [dms-mockup.html](dms-mockup.html) (kept in the repo for reference). The Next.js app mirrors it.

## Palette (CSS vars in [globals.css](src/app/globals.css))

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#F8FAFC` | Table headers, secondary "raised" surfaces. |
| `--page-bg` | `#F0F2F5` | Page background (body). |
| `--surface` | `#F1F5F9` | Hover, secondary tiles. |
| `--paper` | `#FFFFFF` | Cards, sidebar, table rows. |
| `--border` | `#E2E8F0` | Default borders. |
| `--border-2` | `#CBD5E1` | Stronger borders (buttons). |
| `--ink` | `#0F172A` | Primary text. |
| `--ink-2` | `#334155` | Secondary text. |
| `--ink-3` | `#64748B` | Muted labels, placeholders. |
| `--primary` | `#2563EB` | Brand, sortable header icons, focus rings. |
| `--primary-hover` | `#1D4ED8` | Hover state. |
| `--primary-light` | `#EFF6FF` | Active nav background. |
| `--success` | `#059669` | Current status, confidence ≥0.90. |
| `--warning` | `#D97706` | Expiring soon, confidence ≥0.80. |
| `--danger` | `#DC2626` | Expired, confidence <0.80, errors. |

These are mapped into Tailwind via `theme.extend.colors` so `bg-primary`, `text-success` etc. work.

## Typography

- Body: **Noto Sans** variable (var `--font-sans`) loaded via `next/font/google` with `display: swap` and the `wdth` axis enabled.
- Mono: **JetBrains Mono** (var `--font-mono`). Use the `.font-mono` class for IDs, filenames, dates in tables.
- Headings: `text-2xl font-bold tracking-tight`.
- Page subtitle: `text-[14px] text-[var(--ink-3)]`.
- Eyebrow: `.eyebrow` class — 11px, 600 weight, 0.05em letter-spacing, uppercase, ink-3.

## Radii / shadows

- Cards / inputs: `rounded-md` (6px).
- Pills: `rounded-full`.
- Container archive-card: `rounded-[8px]` border + subtle shadow (`.archive-card`).
- Focus state: 3px primary glow (defined in `.tt-input:focus`).

## List table

- Default sort: `document_date DESC`.
- Sortable headers (Document Name, Classification, Doc Date, Status, Confidence) use the [SortHeader](src/components/ListView/SortHeader.tsx) component. Active column shows a coloured chevron (up = asc, down = desc); inactive sortable columns show a dimmed chevron so sortability is discoverable. Toggling the same column reverses direction.
- Long cells wrap via `.text-wrap-cell` (`max-width: 250px; white-space: normal; word-break: break-word`).
- Status pills: pastel background + saturated text. Three variants (`.status-pill.expired/.expiring/.current`) plus a plain "No expiry" label.
- Confidence indicator: monospace percentage + 10px horizontal bar. Colour follows the conf threshold rule below.
- Low-confidence flag: red alert circle adjacent to doc name when `confidence < 0.80`.

## Confidence colour thresholds

```ts
c >= 0.90 → var(--success)
c >= 0.80 → var(--warning)
c <  0.80 → var(--danger) + alert icon next to doc name
```

## Top bar (no sidebar)

[TopBar.tsx](src/components/TopBar.tsx) replaces the previous left sidebar. It has two rows:
- Row 1: app icon (rounded square, primary background, white "D") + "Document Management System" title.
- Row 2: horizontal tab strip — All Documents · Inbox Queue · Expiring Soon · Archive · System Settings.
- Active tab: `border-b-2 border-[var(--primary)] text-[var(--primary)] font-semibold`.
- Inactive tab: `border-transparent text-[var(--ink-3)] hover:text-[var(--ink)]`.
- Badge: monospace 11px, pill, contextual colour (warning for "Expiring Soon").
- On narrow viewports the tab row scrolls horizontally; everything else collapses normally.

## Mobile breakpoint

- `md:` (768px) — top bar visible, table layout active, filter bar inline.
- `<md` — top bar tabs scroll horizontally; table is swapped for stacked [DocumentCard](src/components/ListView/DocumentCard.tsx); filter bar collapses to a "Filters" button opening a bottom sheet.

## Motion

- `.fade-in` — 250ms ease-out fade + translateY(4→0). Applied to view-level mounts.
- `.pulse` — 2s ease-in-out opacity pulse for the expiring-soon dot.

## Components

| Component | File | Notes |
|---|---|---|
| TopBar | [src/components/TopBar.tsx](src/components/TopBar.tsx) | Two-row header: brand + horizontal tab strip. Accepts optional `stats`. Renders active tab from `usePathname` + searchParams. |
| AppShell | [src/components/AppShell.tsx](src/components/AppShell.tsx) | Stacks TopBar above the main content area. Each page-level server component renders one. |
| Dropdown | [src/components/ui/Dropdown.tsx](src/components/ui/Dropdown.tsx) | Single + multi select with checkboxes. |
| MultiSelect | [src/components/ui/MultiSelect.tsx](src/components/ui/MultiSelect.tsx) | Full-width variant used in the edit form. |
| TagInput | [src/components/ui/TagInput.tsx](src/components/ui/TagInput.tsx) | Enter or comma to add. |
| Icon | [src/components/ui/Icon.tsx](src/components/ui/Icon.tsx) | Single SVG component + dictionary of paths. Add icons here, never inline. |
| StatusBadge | [src/components/ListView/StatusBadge.tsx](src/components/ListView/StatusBadge.tsx) | |
| ConfidenceIndicator | [src/components/ListView/ConfidenceIndicator.tsx](src/components/ListView/ConfidenceIndicator.tsx) | |

## Don't

- Don't add new colour tokens without updating this doc.
- Don't introduce a second font family.
- Don't break the table → card collapse below `md:` (Sam tests at 375px and 1440px).
- Don't replace the sortable chevrons with text.
- Don't render emojis (CLAUDE.md rule).
