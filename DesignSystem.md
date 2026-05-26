# Document Management System (DMS) Design System

This document outlines the core UI/UX principles, design tokens, and components used across the DMS application. Any new features or modifications should strictly adhere to these guidelines to maintain a cohesive, premium, and glassmorphism-inspired aesthetic.

## 1. Typography
The application uses modern Google Fonts to establish hierarchy and readability.
- **Base / Sans-Serif:** `Inter` (300, 400, 500, 600, 700). Used for all body text, UI controls, data tables, and forms.
- **Headings:** `Outfit` (400, 500, 600, 700). Used for `h1`-`h6` elements, page titles, and prominent UI markers.
- **Monospace:** `JetBrains Mono`. Used for code snippets, API keys, or strict data representations.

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
- **`.premium-table-container`**: Wraps native HTML `table` elements. Adds a `12px` border radius, a subtle border, and `var(--card-shadow)`.
- **Table Headers (`th`)**: Solid neutral grey background (`#e3e3e3`) with `var(--ink-2)` text, `11px` bold uppercase styling, `0.05em` letter spacing. Bottom border `1px solid #cbd0d6`.
- **Body Rows (`.row`)**: Each row carries a `1px solid #d8dde3` bottom border (kept on the last row too) so dividers stay light but clearly visible. Row cells use `py-[8.5px]` vertical padding (a compact density compared to the previous `py-[9.5px]`). Rows transition to `#f1f5f9` on hover.
- **Sort indicator**: Sortable headers show a stacked up/down arrow icon (`sort`). The active column swaps to `sortUp` or `sortDown` in `var(--primary)` — the inactive arrow within the icon dims to 25% opacity so direction is unambiguous.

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
