# meAnima Studio — Design System (`DESIGN.md`)

**Direction:** **A — Warm Cinema Darkroom** (DaVinci Resolve / Blender Grading Suite archetype)  
**Mode:** Operate (Desktop Creative Tool) · **Surface:** Frameless 4-zone darkroom cockpit

## Palette Tokens
- **Stage Background (`--bg-stage`):** `#0e0e10` (neutral warm charcoal darkroom)
- **Dock Panel (`--bg-panel`):** `#161619`
- **Raised Control (`--bg-raised`):** `#1e1e23`
- **Hover Surface (`--bg-hover`):** `#26262d`
- **Hairline Divider (`--border-hairline`):** `#26262b` (flat separation — zero nested boxes)
- **Primary Ink (`--ink-primary`):** `#f2f0ec`
- **Secondary Ink (`--ink-secondary`):** `#a3a09a`
- **Muted Ink (`--ink-muted`):** `#75726c`
- **Cinema Amber Accent (`--accent-amber`):** `#e5a23e` (active playhead, selected shot, primary CTA)
- **Amber Hover (`--accent-amber-hover`):** `#f0b458`
- **Live Bridge Emerald (`--status-live`):** `#22c55e`
- **Danger (`--status-danger`):** `#e5534b`

## Typography Pairing
- **Display / Headers:** `Space Grotesk` (weights `500`, `600`, `700`)
- **UI & Thai Body:** `IBM Plex Sans Thai` (weights `400`, `500`, `600`, `700`)
- **Timecode / Coordinates / IDs:** `JetBrains Mono` (`font-variant-numeric: tabular-nums`)

## Banned Slop & Invariants
- Zero purple/indigo gradients (`MD301`), neon glow halos (`MD302`), stacked glassmorphism (`MD304`), or nested bordered box-soup (`MD309`).
- All interactive controls include `:focus-visible` amber ring (`MD001`).
- Global `@media (prefers-reduced-motion: reduce)` gate (`MD002`).
- Exactly `1` unified `40px` frameless header bar (`decorations: false` in Tauri).
- Thin `1px` broadcast safe-zone crosshairs — never opaque colored slabs.
- Custom thin `6px` dark scrollbars across all docks.
