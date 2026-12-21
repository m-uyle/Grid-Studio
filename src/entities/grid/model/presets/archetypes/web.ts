/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { DEFAULT_WEB_ARCHETYPE_BASE } from "../../core/defaults";
import { createArchetypeFactory } from "./define-archetypes";

/** Sets equal margins on all four sides (`px`). */
const uniformMargins = (value: number) =>
  ({
    marginTop: value,
    marginRight: value,
    marginBottom: value,
    marginLeft: value,
  }) as const;

/** Sets equal horizontal and vertical gutters (`px`). */
const uniformGutters = (value: number) =>
  ({
    gutterX: value,
    gutterY: value,
  }) as const;

const defineWebArchetypes = createArchetypeFactory("web");

/**
 * Built-in web grid archetypes (`px` units).
 */
export const WEB_ARCHETYPES = defineWebArchetypes({
  // =========================================================================
  // WEB: Mobile Devices (390–430px)
  // =========================================================================
  "mobile-app-feed": {
    name: "Mobile Feed (4-Col)",
    category: "mobile",
    formatId: "mobile-390",
    columns: 4,
    rows: 8,
    ...uniformMargins(16),
    ...uniformGutters(12),
    baselineStep: 4,
    spatialCadence: "4pt",
  },
  "mobile-single-reader": {
    name: "Mobile Reader (1-Col Body)",
    category: "mobile",
    formatId: "mobile-390",
    columns: 1,
    rows: 6,
    marginTop: 20,
    marginRight: 20,
    marginBottom: 24,
    marginLeft: 20,
    gutterX: 0,
    gutterY: 16,
    baselineStep: 4,
    spatialCadence: "4pt",
  },
  "mobile-catalog-2": {
    name: "Mobile Catalog (2-Col Cards)",
    category: "mobile",
    formatId: "mobile-390",
    columns: 2,
    rows: 6,
    ...uniformMargins(16),
    ...uniformGutters(12),
    baselineStep: 4,
    spatialCadence: "4pt",
  },
  "mobile-micro-6": {
    name: "Mobile Utility (6-Col Micro)",
    category: "mobile",
    formatId: "mobile-390",
    columns: 6,
    rows: 10,
    ...uniformMargins(12),
    ...uniformGutters(8),
    baselineStep: 4,
    spatialCadence: "4pt",
  },

  // =========================================================================
  // WEB: Tablets (768–1024px)
  // =========================================================================
  "tablet-portrait-6": {
    name: "Tablet Portrait (6-Col)",
    category: "tablet",
    formatId: "tablet-820",
    columns: 6,
    rows: 6,
    ...uniformMargins(32),
    ...uniformGutters(20),
    baselineStep: 8,
    spatialCadence: "4pt",
  },
  "tablet-landscape-8": {
    name: "Tablet Landscape (8-Col)",
    category: "tablet",
    formatId: "ipad-pro-12-landscape",
    columns: 8,
    rows: 6,
    ...uniformMargins(32),
    ...uniformGutters(24),
    baselineStep: 8,
    spatialCadence: "8pt",
  },

  // =========================================================================
  // WEB: Desktop & Web Systems (1280–1920px)
  // =========================================================================
  "swiss-universal": {
    name: "Swiss Universal (12-Col)",
    category: "desktop",
    ...DEFAULT_WEB_ARCHETYPE_BASE,
  },
  "swiss-classic-3": {
    name: "Swiss Tri-Column (3-Col Editorial)",
    category: "desktop",
    formatId: "web-1440-810",
    columns: 3,
    rows: 4,
    ...uniformMargins(48),
    ...uniformGutters(32),
    baselineStep: 8,
    spatialCadence: "8pt",
  },
  "bureau-rhythm": {
    name: "Bureau Hierarchy (Inner < Outer)",
    category: "desktop",
    formatId: "web-1440-810",
    columns: 8,
    rows: 6,
    marginTop: 48,
    marginRight: 48,
    marginBottom: 56,
    marginLeft: 48,
    ...uniformGutters(24),
    baselineStep: 8,
    spatialCadence: "8pt",
  },
  "dense-web-dashboard": {
    name: "Dense Dashboard (16-Col)",
    category: "desktop",
    formatId: "desktop-1920",
    columns: 16,
    rows: 8,
    ...uniformMargins(24),
    ...uniformGutters(16),
    baselineStep: 4,
    spatialCadence: "8pt",
  },
  "dense-terminal-24": {
    name: "Data Terminal (24-Col Grid)",
    category: "desktop",
    formatId: "desktop-1920",
    columns: 24,
    rows: 12,
    ...uniformMargins(16),
    ...uniformGutters(8),
    baselineStep: 4,
    spatialCadence: "8pt",
  },
  "storytelling-landing": {
    name: "Storytelling Landing",
    category: "desktop",
    formatId: "desktop-1920",
    columns: 12,
    rows: 5,
    ...uniformMargins(64),
    ...uniformGutters(32),
    baselineStep: 8,
    spatialCadence: "8pt",
  },
  "obys-editorial-5": {
    name: "Obys Editorial (5-Col Asymmetric)",
    category: "desktop",
    formatId: "web-1440-810",
    columns: 5,
    rows: 4,
    ...uniformMargins(64),
    ...uniformGutters(24),
    baselineStep: 8,
    spatialCadence: "8pt",
  },
  "obys-progressive-7": {
    name: "Obys Progressive (7-Col)",
    category: "desktop",
    formatId: "desktop-1920",
    columns: 7,
    rows: 5,
    ...uniformMargins(56),
    ...uniformGutters(20),
    baselineStep: 8,
    spatialCadence: "4pt",
  },

  // =========================================================================
  // WEB: Modular & Golden Canon
  // =========================================================================
  "ecommerce-matrix": {
    name: "E-Commerce Matrix (1:1)",
    category: "modular",
    formatId: "desktop-1920",
    columns: 12,
    rows: 6,
    ...uniformMargins(32),
    ...uniformGutters(20),
    baselineStep: 8,
    spatialCadence: "4pt",
  },
  "deck-keynote": {
    name: "Presentation Keynote (16:9)",
    category: "modular",
    formatId: "desktop-1920",
    columns: 8,
    rows: 4,
    ...uniformMargins(56),
    ...uniformGutters(28),
    baselineStep: 8,
    spatialCadence: "4pt",
  },
  "golden-poster": {
    name: "Golden Ratio Poster (6-Col φ)",
    category: "modular",
    formatId: "macbook-1440",
    columns: 6,
    rows: 4,
    marginTop: 52,
    marginRight: 32,
    marginBottom: 84,
    marginLeft: 32,
    ...uniformGutters(20),
    baselineStep: 8,
    spatialCadence: "4pt",
  },
  "brand-identity": {
    name: "Brand Identity System (8×8)",
    category: "modular",
    formatId: "macbook-1440",
    columns: 8,
    rows: 8,
    ...uniformMargins(48),
    ...uniformGutters(16),
    baselineStep: 8,
    spatialCadence: "8pt",
  },
});
