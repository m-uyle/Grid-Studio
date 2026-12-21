/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const HTML_CHAR_PATTERN = /[<>&]/u;

/** Returns `true` when `value` is a finite number strictly greater than `0`. */
export const isPositiveFinite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;
const SCRIPT_OR_STYLE_TAG_PATTERN =
  /<(?<tag>script|style|noscript)\b[^>]*>[\s\S]*?<\/\k<tag>>/giu;
const HTML_TAG_PATTERN = /<[^>]*>/gu;
const FALLBACK_URL_ORIGIN = "https://grid-studio.invalid";

export const SAFE_DATA_IMAGE_URL_PATTERN =
  /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/]+=*$/iu;

export const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml);base64,[A-Za-z0-9+/]+=*$/iu;

const SAFE_URL_PROTOCOLS = new Set([
  "http:",
  "https:",
  "mailto:",
  "tel:",
  "blob:",
]);

const stripHtmlTagsFallback = (dirty: string): string => {
  let prev = dirty.replace(SCRIPT_OR_STYLE_TAG_PATTERN, "");
  let next = prev.replace(HTML_TAG_PATTERN, "");
  while (next !== prev) {
    prev = next;
    next = prev.replace(HTML_TAG_PATTERN, "");
  }
  return next.trim();
};

/**
 * Strips all HTML markup, leaving only safe plain text without HTML-encoding
 * plain characters like '&' when rendered in React text nodes.
 */
export const sanitizeText = (dirty: string): string => {
  if (typeof dirty !== "string" || !dirty) {
    return "";
  }
  if (!HTML_CHAR_PATTERN.test(dirty)) {
    return dirty.trim();
  }
  if (typeof DOMParser === "undefined") {
    return stripHtmlTagsFallback(dirty);
  }
  const doc = new DOMParser().parseFromString(dirty, "text/html");
  for (const el of doc.body.querySelectorAll("script, style, noscript")) {
    el.remove();
  }
  return (doc.body.textContent ?? "").trim();
};

const stripControlAndSpaces = (input: string): string => {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x20 && code !== 0x7f) {
      out += ch;
    }
  }
  return out;
};

/**
 * Validates that a URL uses an explicit safe protocol allowlist (or a safe
 * relative path without protocol-relative `//` authority bypasses).
 */
export const isSafeUrl = (url: string): boolean => {
  if (typeof url !== "string" || !url) {
    return false;
  }
  const compact = stripControlAndSpaces(url);
  if (!compact || compact.startsWith("//")) {
    return false;
  }
  if (compact.toLowerCase().startsWith("data:")) {
    return SAFE_DATA_IMAGE_URL_PATTERN.test(compact);
  }
  try {
    const base =
      typeof window === "undefined"
        ? FALLBACK_URL_ORIGIN
        : window.location.origin;
    const parsed = new URL(url.trim(), base);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
};
