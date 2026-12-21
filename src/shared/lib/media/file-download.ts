/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { isSafeUrl, SAFE_DATA_IMAGE_URL_PATTERN } from "../sanitizer";

const DEFAULT_FILENAME = "export";
const MAX_FILENAME_LENGTH = 200;
const MAX_EXTENSION_LENGTH = 24;
const OBJECT_URL_REVOKE_DELAY_MS = 10_000;
const EDGE_DOTS_AND_SPACES_PATTERN = /^[\s.]+|[\s.]+$/gu;
const WINDOWS_RESERVED_FILENAME_PATTERN =
  /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\s*\.|$)/iu;

const INVALID_FILENAME_CHARS = new Set([
  "\\",
  "/",
  ":",
  "*",
  "?",
  '"',
  "<",
  ">",
  "|",
]);

const isControlChar = (code: number): boolean =>
  code <= 0x1f || code === 0x7f || (code >= 0x80 && code <= 0x9f);

const cleanFilenamePart = (raw: string): string => {
  if (typeof raw !== "string") {
    return "";
  }
  let cleaned = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    cleaned += isControlChar(code) || INVALID_FILENAME_CHARS.has(ch) ? "-" : ch;
  }
  return cleaned.replace(EDGE_DOTS_AND_SPACES_PATTERN, "");
};

const truncateFilename = (name: string): string => {
  const chars = Array.from(name);
  if (chars.length <= MAX_FILENAME_LENGTH) {
    return name;
  }
  const dotIndex = name.lastIndexOf(".");
  const ext = dotIndex > 0 ? name.slice(dotIndex) : "";
  const extChars = Array.from(ext);
  if (extChars.length > 1 && extChars.length <= MAX_EXTENSION_LENGTH) {
    const baseBudget = Math.max(1, MAX_FILENAME_LENGTH - extChars.length);
    const base = Array.from(name.slice(0, dotIndex))
      .slice(0, baseBudget)
      .join("")
      .replace(EDGE_DOTS_AND_SPACES_PATTERN, "");
    return `${base || DEFAULT_FILENAME}${ext}`;
  }
  return (
    chars
      .slice(0, MAX_FILENAME_LENGTH)
      .join("")
      .replace(EDGE_DOTS_AND_SPACES_PATTERN, "") || DEFAULT_FILENAME
  );
};

const sanitizeFilename = (
  filename: string,
  fallback = DEFAULT_FILENAME
): string => {
  const safeFallback = cleanFilenamePart(fallback) || DEFAULT_FILENAME;
  const normalized = cleanFilenamePart(filename) || safeFallback;
  const truncated = truncateFilename(normalized);
  return WINDOWS_RESERVED_FILENAME_PATTERN.test(truncated)
    ? `_${truncated}`
    : truncated;
};

const triggerAnchorDownload = (
  href: string,
  filename: string,
  fallbackFilename = DEFAULT_FILENAME
): void => {
  if (typeof document === "undefined") {
    return;
  }
  const anchor = document.createElement("a");
  anchor.hidden = true;
  anchor.rel = "noopener";
  anchor.href = href;
  anchor.download = sanitizeFilename(filename, fallbackFilename);
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
};

/**
 * Downloads text or binary content as a client-side file using a temporary ObjectURL.
 * When `content` is already a `Blob`, `mimeType` is ignored and `content.type` is preserved.
 */
export const downloadFile = (
  content: BlobPart,
  filename: string,
  mimeType = "text/plain;charset=utf-8",
  fallbackFilename = DEFAULT_FILENAME
): void => {
  if (typeof document === "undefined") {
    return;
  }
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    triggerAnchorDownload(url, filename, fallbackFilename);
  } finally {
    // Delay revocation so Safari/WebKit finishes initiating the download before the URL is freed.
    globalThis.setTimeout(
      () => URL.revokeObjectURL(url),
      OBJECT_URL_REVOKE_DELAY_MS
    );
  }
};

/**
 * Downloads a validated `blob:` ObjectURL or raster `data:image/*;base64,` URL.
 */
export const downloadImageUrl = (
  url: string,
  filename: string,
  fallbackFilename = DEFAULT_FILENAME
): void => {
  const trimmed = typeof url === "string" ? url.trim() : "";
  const normalized = trimmed.toLowerCase();
  const isAllowedRaster =
    normalized.startsWith("blob:") ||
    SAFE_DATA_IMAGE_URL_PATTERN.test(normalized);
  if (!(isSafeUrl(trimmed) && isAllowedRaster)) {
    throw new Error("Unsafe URL rejected for download");
  }
  triggerAnchorDownload(trimmed, filename, fallbackFilename);
};
