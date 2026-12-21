/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const DEFAULT_ROOT_FONT_SIZE_PX = 16;

/**
 * Media query for the mobile layout breakpoint.
 * Keep in sync with `@media (width <= 768px)` rules in CSS.
 */
export const MOBILE_MEDIA_QUERY = "(width <= 768px)";

/**
 * Returns `true` when running in a browser whose viewport matches `MOBILE_MEDIA_QUERY`.
 */
export const isMobileViewport = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia(MOBILE_MEDIA_QUERY).matches;

/**
 * Returns the computed root (`<html>`) font size in pixels, falling back to `16` in SSR or invalid states.
 */
export const getRootFontSize = (): number => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return DEFAULT_ROOT_FONT_SIZE_PX;
  }
  const parsed = Number.parseFloat(
    window.getComputedStyle(document.documentElement).fontSize
  );
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_ROOT_FONT_SIZE_PX;
};

/**
 * Returns the root font scale relative to the 16px browser default (`getRootFontSize() / 16`).
 */
export const getRemScale = (): number =>
  getRootFontSize() / DEFAULT_ROOT_FONT_SIZE_PX;

/**
 * Focus `element` without scrolling and select all of its text contents
 * so the user can manually copy when programmatic clipboard access is denied.
 */
export const selectElementText = (element: HTMLElement): boolean => {
  element.focus({ preventScroll: true });

  if (
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLInputElement
  ) {
    element.select();
    return true;
  }

  const selection = window.getSelection();
  if (!selection) {
    return false;
  }

  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
};
