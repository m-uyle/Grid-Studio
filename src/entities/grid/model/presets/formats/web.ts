/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { createFormatCatalog } from "./define-formats";
import type { WebFormatCategory, WebFormatPreset } from "./types";

const defineWebFormats = createFormatCatalog<"px", WebFormatCategory>("px");

export const WEB_PRESETS = defineWebFormats({
  "Desktop & Displays": [
    {
      id: "web-1440-810",
      name: "Web Universal 16:9",
      width: 1440,
      height: 810,
    },
    {
      id: "desktop-1920",
      name: "Desktop Full HD",
      width: 1920,
      height: 1080,
    },
    {
      id: "desktop-2560",
      name: "Desktop QHD 2K",
      width: 2560,
      height: 1440,
    },
    {
      id: "desktop-4k",
      name: "Desktop 4K UHD",
      width: 3840,
      height: 2160,
    },
    {
      id: "macbook-16",
      name: 'MacBook Pro 16"',
      width: 1728,
      height: 1117,
    },
    {
      id: "macbook-14",
      name: 'MacBook Pro 14"',
      width: 1512,
      height: 982,
    },
    {
      id: "macbook-1440",
      name: "Laptop WXGA+",
      width: 1440,
      height: 900,
    },
    {
      id: "compact-1280",
      name: "Compact Laptop",
      width: 1280,
      height: 800,
    },
    {
      id: "ultrawide-3440",
      name: "Ultrawide QHD",
      width: 3440,
      height: 1440,
    },
  ],

  Tablets: [
    {
      id: "ipad-pro-12",
      name: 'iPad Pro 12.9"',
      width: 1024,
      height: 1366,
    },
    {
      id: "ipad-pro-12-landscape",
      name: 'iPad Pro 12.9" Landscape',
      width: 1366,
      height: 1024,
    },
    {
      id: "tablet-820",
      name: 'Tablet Portrait / iPad Air 11"',
      width: 820,
      height: 1180,
    },
    {
      id: "ipad-mini",
      name: "iPad Mini",
      width: 744,
      height: 1133,
    },
  ],

  "Mobile Devices": [
    {
      id: "mobile-390",
      name: "Mobile Standard / iPhone 14",
      width: 390,
      height: 844,
    },
    {
      id: "iphone-16-pro",
      name: "iPhone 16 Pro",
      width: 402,
      height: 874,
    },
    {
      id: "iphone-16-pro-max",
      name: "iPhone 16 Pro Max",
      width: 440,
      height: 956,
    },
    {
      id: "iphone-se",
      name: "iPhone SE / Compact",
      width: 375,
      height: 667,
    },
    {
      id: "android-pixel",
      name: "Google Pixel / Android Large",
      width: 412,
      height: 915,
    },
    {
      id: "android-galaxy",
      name: "Samsung Galaxy / Standard",
      width: 360,
      height: 800,
    },
  ],

  "Social & Media": [
    {
      id: "social-story-9-16",
      name: "Story / Reel 9:16",
      width: 1080,
      height: 1920,
    },
    {
      id: "social-square-1-1",
      name: "Social Post 1:1",
      width: 1080,
      height: 1080,
    },
    {
      id: "social-portrait-4-5",
      name: "Social Portrait 4:5",
      width: 1080,
      height: 1350,
    },
    {
      id: "social-banner-og",
      name: "Social Share / OpenGraph",
      width: 1200,
      height: 630,
    },
  ],
}) satisfies readonly WebFormatPreset[];
