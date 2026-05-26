# Document Management System (DMS) Design System

This document outlines the core UI/UX principles, design tokens, and components used across the DMS application. Any new features or modifications should strictly adhere to these guidelines to maintain a cohesive, premium, and glassmorphism-inspired aesthetic.

## 1. Typography
A single self-hosted variable font carries the whole app — no external CDNs, no font-loading cascade.
- **Single family:** `Noto Sans` (variable, weight 100–900), shipped from [public/fonts/NotoSans-Variable.woff2](public/fonts/NotoSans-Variable.woff2) via `next/font/local`. Exposed as `var(--font-sans)`.
- Body, headings, eyebrows, the `.font-mono` utility, and the previous `Inter`/`Outfit`/`JetBrains Mono` references all resolve to Noto Sans. `.font-mono` keeps `font-variant-numeric: tabular-nums` so digit columns stay aligned.

## 2. Color Palette (Slate/Black Theme)
The application avoids generic primary colors in favor of a sleek, premium Slate/Black gradient aesthetic. All colors are managed via CSS Variables in `globals.css`.

### Core Branding
- **Primary:** `var(--primary)` (`#0f172a` / Slate 900)
- **Primary Hover:** `var(--primary-hover)` (`#020617` / Slate 950)
- **Primary Light:** `var(--primary-light)` (`rgba(15, 23, 42, 0.1)`)
- **Primary Gradient:** `var(--primary-gradient)` (`linear-gradient(135deg, #334155 0%, #0f172a 100%)`)

### Typography & Ink
- **Ink (Primary Text):** `var(--ink)` (`#1e293b`)
- **Ink 2 (Secondary Text):** `var(--ink-2)` (`#475569`)
- **Ink 3 (Tertiary Text / Eyebrows):** `var(--ink-3)` (`#64748b`)

### Backgrounds & Surfaces
- **Page Background:** `var(--page-bg)` (Subtle diagonal gradient `#fdfbfb` to `#ebedee`)
- **Glass Surface:** `var(--surface)` (`rgba(255, 255, 255, 0.7)`)
- **Solid Surface:** `var(--surface-solid)` / `var(--paper)` (`#ffffff`)

### Status Indicators
- **Success:** `var(--success)` (`#10b981`)
- **Warning:** `var(--warning)` (`#f59e0b`)
- **Danger:** `var(--danger)` (`#ef4444`)

## 3. UI Components & Geometry
We enforce a clean geometric style. **Box-shadows are strictly removed from interactive elements** (buttons and inputs) to favor a flat, modern interaction model, while shadows are reserved strictly for layout layering (cards, glass panels).

### Corner Radii
- **Buttons & Inputs:** `5px`
- **App Logo / Icons:** `5px`
- **Cards & Data Tables:** `12px` to `16px`
- **Status Pills:** `999px` (Fully rounded)

### Buttons
Use the predefined CSS classes for buttons rather than Tailwind utilities.
- **Primary Button (`.btn-primary`):** Uses the `var(--primary-gradient)` background with white text, `5px` border radius, and **no box-shadow**. On hover, it translates `-2px` upwards.
- **Ghost Button (`.btn-ghost`):** Uses `var(--ink-2)` text on a transparent background with a `5px` border radius. On hover, it transitions to `var(--primary)` text with a `var(--primary-light)` background.

### Forms & Inputs
- **Inputs (`.tt-input`):** Uses a `var(--surface-solid)` background with a `var(--border-2)` stroke and a strict `5px` border radius. On focus, they receive a crisp `4px` `var(--primary-light)` focus ring (no generic browser outlines) and translate `-1px` upwards.

### Glassmorphism & Layout Layering
- **`.glass-panel`**: Used for sticky headers (like the TopBar). Employs a `16px` backdrop blur, a `0.7` opacity white background, and a subtle drop shadow (`var(--glass-shadow)`).
- **`.glass-card`**: Used for major content blocks (like Upload sections). Uses an `0.85` opacity white background, a `16px` backdrop blur, and `var(--card-shadow)`. Elevates slightly on hover.

### Data Tables
- **`.premium-table-container`**: Wraps native HTML `table` elements. Adds a `12px` border radius, a subtle border, and `var(--card-shadow)`. Uses `table-fixed` + `w-full` so column widths are honoured exactly and the table never overflows horizontally on a desktop viewport.
- **Table Headers (`th`)**: Solid neutral grey background (`#e3e3e3`) with `var(--ink-2)` text, `11px` bold uppercase styling, `0.05em` letter spacing. Bottom border `1px solid #aab0b6`. The `thead` is `sticky top-0` inside the scrolling area so headings stay visible while rows scroll.
- **Body Rows (`.row`)**: Each row carries a `1px solid #b8bdc4` bottom border (Excel-style — distinct, not faint; kept on the last row too). Row cells use `py-[7.5px]` vertical padding. Rows transition to `#f1f5f9` on hover. Truncation rules: Document Name, Type, Owner/User, Classification, Doc Date, and Status all stay on a single line (`truncate` / `whitespace-nowrap`) — over-long values get clipped with an ellipsis (with the full string in the `title=` attribute) so columns never grow a second line.
- **Column widths (list)**: Document Name fills the remaining width (single-line truncate). Type 132, Owner/User 132, Classification 154, Doc Date 112 (fits `26 Jan 2026`), Status 124 (fits `Expired · 387d`), Tags 180, Confidence 100, Action 80 — all in pixels.
- **Sort indicator**: Sortable headers show a stacked up/down arrow icon (`sort`). The active column swaps to `sortUp` or `sortDown` in `var(--primary)` — the inactive arrow within the icon dims to 25% opacity. Sortable columns: Document Name, Type, Owner/User, Classification, Doc Date, Status (by expiry_date), Confidence.
- **Pagination row**: Sits *outside* the scrolling area as a sticky footer (`shrink-0`, `border-t`, `bg-[var(--surface-solid)]`) so prev/next/page-number controls remain visible at the viewport bottom regardless of scroll position.

### Tag pills (`.tag-pill`)
Used in both the list view (Tags column) and the edit view (`TagInput`). A rounded-full chip with `2px 8px` padding, `11px` font, `1px solid #d8dde3` border on a `#f1f5f9` background, `var(--ink-2)` text. Groups use `.tag-pill-group` (`flex flex-wrap gap-1`). The edit-view variant adds a small `Icon name="x"` remove button inside the pill.

### Status Pills
- **`.status-pill`**: Highly compact layout. Uses `2px 8px` padding, a `12px` font size, and `gap: 6px` for optional icons.
- **Modifiers:** `.current` (Green), `.expiring` (Amber), `.expired` (Red). Avoid heavy gradients on pills.

## 4. Vertical Tabs (Settings Pattern)
For complex pages like Settings, use the **Vertical Tab** layout pattern:
- **Container:** `flex flex-col md:flex-row gap-8 w-full`
- **Sidebar:** A `w-64 shrink-0` aside containing navigation buttons.
- **Tab Buttons:** Use `gap-3 px-4 py-3 rounded-r-lg text-[14px]`. 
  - *Active state:* White background, `var(--primary)` text, and a `border-l-4 border-[var(--primary)]` marker.
  - *Inactive state:* `var(--ink-2)` text, `hover:bg-white/60`.

## 5. App Logo
The app logo ("D") uses a `w-10 h-10` square with a `5px` border radius, a slate gradient background (`from-slate-800 to-slate-950`), and bold `24px` white text. It explicitly does not use any box shadows to maintain crisp branding. The `public/favicon.svg` is kept in sync with these dimensions and radii.
