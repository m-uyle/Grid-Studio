/**
 * @license
 * SPDX-License-Identifier: MIT
 */

export const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" &&
  typeof HTMLElement.prototype.showPopover === "function" &&
  Object.hasOwn(HTMLElement.prototype, "popover");

export const SUPPORTS_ANCHOR_POSITIONING =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("position-area", "block-end span-inline-end");

export const SUPPORTS_SCROLL_TIMELINE =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("animation-timeline", "scroll()");

export const SUPPORTS_ARIA_NOTIFY =
  typeof HTMLElement !== "undefined" && "ariaNotify" in HTMLElement.prototype;
