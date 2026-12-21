# Grid Studio

Parametric harmonic grid generator for design. Runs 100% client-side with zero telemetry, strict Content Security Policy, and offline PWA support.

![Grid Studio workspace](./.github/assets/workspace.png)

## Engine & Architecture

- **Dual-Mode Lattice Solver (`LatticeSolver`):** supports **Harmonic** (baseline-snapped) and **Strict** (free-fit) solving modes. In Harmonic mode, row heights and vertical gutters are solved as integer multiples of the baseline step so every horizontal module boundary aligns with the typographic rhythm; in Strict mode, rows fit freely to the domain unit step.
- **Weighted Candidate Ranking & Fallback (`lattice-scoring`, `lattice-fallback`):** evaluates nearby feasible pitches along both axes, scoring candidates by balancing unused canvas span, margin deviation, and gutter accuracy. Remaining space is distributed into quantized outer margins while respecting individual side locks, with a proportional fallback solver guaranteeing a non-overflowing layout even under tight constraints.
- **Spatial Cadence & Remainder Absorption (`cadence`, `absorbRemainder`):** audits margins, gutters, and baseline steps against the active Web spatial cadence or Print step, offering one-click snapping for unlocked areas. A dedicated remainder-absorption pass folds sub-pixel column remainders into unlocked horizontal margins.
- **Square Module Optimizer (`fitSquareModule`):** searches feasible row counts and vertical margin adjustments to bring grid cells to a one-to-one square proportion while preserving baseline alignment and locked row counts.
- **Harmony Randomizer (`HarmonicRandomizer`):** generates lock-respecting grid compositions from clean integer divisors and proportional margins, then runs remainder absorption so randomized layouts stay mathematically exact.
- **State, History & Per-Format Sync (`ReactiveGridStore`, `HistoryStack`, `per-format-sync`):** separates transient slider scrubbing from committed undo/redo snapshots, persists workspace state and custom presets locally with schema validation and cross-tab sync, and isolates or synchronizes grid overrides across multiple open formats via a memoized `WeakMap` scene cache.

## Features

### Domains, Formats & Presets

- **Web & Print domains:** switch between pixel-based Web layouts and millimeter/point-based Print layouts with automatic rescaling and domain-appropriate precision.
- **Print Spread & Web Cadence:** toggle between single pages and two-page facing spreads (with Inside/Outside margins and mirrored verso/recto guides) in Print, or switch between base-unit snapping and free spacing in Web.
- **Formats & Archetypes:** curated catalog of device, editorial, and print formats plus classic and modern grid archetypes (Swiss modular systems, Tschichold and Villard canons, Emil Ruder square grids).
- **Custom Presets & Portability:** save, inline-rename, and undo-delete custom formats and grids, or export and import preset libraries as versioned JSON.

### Parametric Controls & Diagnostics

- **Scrubbers, Axis Links & Locks:** drag-to-scrub or type exact values for dimensions, columns, rows, margins, gutters, and baseline step; link horizontal/vertical margin and gutter axes; lock individual fields so optimizers and randomizers preserve fixed constraints.
- **Constraint & Cadence Feedback:** displays solved actual-value badges with diff tooltips when constraints override an input, surfaces `Constrained` and `Subpixel alert!` diagnostics, and provides `Fit 1:1` square-module optimization and `Harmony Randomize`.

### Format Bar & Multi-Artboard Family View

- **Adaptive Tab Strip:** multi-format tab bar with orientation flipping, per-tab close confirmations, and two-tier responsive compression with an overflow format switcher.
- **Multi-Format Sync & Family View:** edit formats independently or toggle `Sync` across all open tabs, and switch to **Family View** to inspect multiple artboards side-by-side with `Balanced` or `1:1` scaling and collision-free per-artboard metric cards.

### CAD Viewport, HUD & Reference Overlay

- **Interactive Canvas:** smooth pan (middle-click, `Alt + drag`, or `Space + drag`), cursor-centered wheel and trackpad pinch zoom, automatic fit-to-screen framing, and toggleable layer visibility for columns, rows, modules, and baselines.
- **Live Metrics HUD:** collapsible bottom metrics bar adapting across density modes to show grid counts, module dimensions and aspect ratio, gutters, margins, and baseline cadence.
- **Reference Image Overlay:** drag-and-drop raster images or DOMPurify-sanitized `SVG` mockups under the grid with difference blending, independent grid/image opacity scrubbers, undoable removal, and an unsaved-work guard before closing the tab.

### Multi-Format Export

- **Seven Export Targets:** Figma Layout Grid JSON (plus direct SVG copy for Figma), CSS Grid variables, Tailwind CSS, W3C Design Tokens (`DTCG`), Vector `SVG` (preview and code), Raster `PNG` (with Web scale and Print DPI presets), and Presets JSON.
- **Scope & Backdrop:** export either the active format or the full format family, with selectable white or transparent backdrops for visual exports.

### Reliability & Responsive UX

- **Resilient Workspace:** isolated error boundaries for the sidebar and canvas, offline-ready Service Worker caching with an offline status banner, swipe-to-dismiss mobile drawer with focus restoration, and full keyboard navigation.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y` | Redo |
| `Ctrl/Cmd + E` | Toggle Export modal |
| `R` | Randomize harmonic grid |
| `Space` (hold + drag) | Pan CAD viewport |
| `Ctrl/Cmd + +` / `Ctrl/Cmd + -` | Zoom in / out |
| `Ctrl/Cmd + 0` | Zoom to 100% |
| `Shift + 1` | Fit artboard to screen |
| `Escape` | Close mobile sidebar / active overlay |

## License

[MIT](./LICENSE)
