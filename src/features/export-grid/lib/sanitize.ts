/**
 * @license
 * SPDX-License-Identifier: MIT
 */

/**
 * Textual serialization sanitizers for `export-grid` outputs (CSS/HTML comments
 * and unquoted CSS `<custom-ident>` slugs). For runtime DOM/URL sanitization,
 * use `@/shared/lib/sanitizer` instead.
 */

const CSS_COMMENT_CLOSE_RE = /\*\//gu;
const LINE_BREAK_RE = /[\r\n\u2028\u2029]+/gu;
const HTML_COMMENT_OPEN_RE = /<!--/gu;
const HTML_COMMENT_DASHES_RE = /--/gu;
const HTML_COMMENT_LEADING_GT_RE = /^(?<dash>-?)>/u;
const HTML_COMMENT_TRAILING_DASH_RE = /-$/u;
const DIACRITIC_MARKS_RE = /\p{Mn}/gu;
const CYRILLIC_CHAR_RE = /[а-яё]/gu;
const CSS_SLUG_INVALID_RE = /[^a-z0-9-]+/gu;
const EDGE_DASHES_RE = /^-+|-+$/gu;
const LEADING_DIGIT_RE = /^\d/u;
const CONTROL_CHARS_RE = /\p{Cc}/gu;
const LEADING_DOLLARS_RE = /^\$+/u;
const INVALID_DTCG_CHARS_RE = /[.{}]/gu;
const MULTI_DASH_RE = /-+/gu;
const XML_ID_INVALID_RE = /[^a-zA-Z0-9_-]/gu;
const XML_ID_START_RE = /^[a-zA-Z_]/u;
const XML_ID_TRIM_DASH_RE = /^-+|-+$/gu;
const HASH_BASE = 31;
const HASH_MODULO = 2_147_483_647;

const CSS_SLUG_PREFIX = "g-";
const CSS_RESERVED_IDENTS = new Set([
  "initial",
  "inherit",
  "unset",
  "revert",
  "revert-layer",
  "default",
]);

const CYRILLIC_TRANSLIT_MAP: Readonly<Record<string, string>> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const asString = (value: unknown): string =>
  typeof value === "string" ? value : "";

const transliterateCyrillic = (value: string): string =>
  value.replace(CYRILLIC_CHAR_RE, (ch) => CYRILLIC_TRANSLIT_MAP[ch] ?? ch);

const normalizeSlugPart = (value: unknown): string => {
  const lowered = asString(value).toLowerCase();
  return transliterateCyrillic(lowered)
    .normalize("NFKD")
    .replace(DIACRITIC_MARKS_RE, "")
    .replace(CSS_SLUG_INVALID_RE, "-")
    .replace(EDGE_DASHES_RE, "");
};

/** Options for comment sanitization. */
export interface CommentSanitizeOptions {
  /** Collapse line breaks into spaces for single-line comment headers. */
  singleLine?: boolean;
}

const applyCommentOptions = (
  value: unknown,
  options?: CommentSanitizeOptions
): string => {
  const safe = asString(value);
  return options?.singleLine ? safe.replace(LINE_BREAK_RE, " ") : safe;
};

/** Escapes closing comment sequences so untrusted strings cannot break out of CSS comments. */
export const sanitizeCssComment = (
  value: unknown,
  options?: CommentSanitizeOptions
): string =>
  applyCommentOptions(value, options).replace(CSS_COMMENT_CLOSE_RE, "* /");

/** Escapes sequences forbidden by the HTML comment grammar so untrusted strings remain valid inside HTML comments. */
export const sanitizeHtmlComment = (
  value: unknown,
  options?: CommentSanitizeOptions
): string =>
  applyCommentOptions(value, options)
    .replace(HTML_COMMENT_OPEN_RE, "‹!--")
    .replace(HTML_COMMENT_DASHES_RE, "—")
    .replace(HTML_COMMENT_LEADING_GT_RE, "$<dash>›")
    .replace(HTML_COMMENT_TRAILING_DASH_RE, "—");

/**
 * Normalizes an arbitrary identifier into a lowercase ASCII CSS-safe
 * unquoted `<custom-ident>` slug, transliterating Cyrillic and guarding
 * leading digits and CSS-wide keywords.
 */
export const toCssSlug = (value: unknown, fallback: unknown = ""): string => {
  const slug = normalizeSlugPart(value) || normalizeSlugPart(fallback);
  if (!slug) {
    return "";
  }
  return LEADING_DIGIT_RE.test(slug) || CSS_RESERVED_IDENTS.has(slug)
    ? `${CSS_SLUG_PREFIX}${slug}`
    : slug;
};

/** Sanitizes an identifier into a valid W3C DTCG 2025.10 token/group key. */
export const sanitizeDtcgKey = (raw: string, fallback: string): string => {
  const cleaned = raw
    .replace(CONTROL_CHARS_RE, "")
    .trim()
    .replace(LEADING_DOLLARS_RE, "")
    .replace(INVALID_DTCG_CHARS_RE, "-")
    .replace(MULTI_DASH_RE, "-")
    .replace(EDGE_DASHES_RE, "");
  return cleaned.length > 0 ? cleaned : fallback;
};

/** Escapes special XML characters for safe interpolation in SVG attributes and text nodes. */
export const escapeXml = (unsafe: string): string =>
  unsafe
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&#039;");

const hashString = (input: string): string => {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * HASH_BASE + input.charCodeAt(i)) % HASH_MODULO;
  }
  return hash.toString(36);
};

/** Normalizes an arbitrary string into a collision-resistant XML `id` attribute. */
export const slugifyXmlId = (value: string): string => {
  const raw = value || "grid";
  const replaced = raw
    .replace(XML_ID_INVALID_RE, "-")
    .replace(XML_ID_TRIM_DASH_RE, "");
  // Append a deterministic hash when characters were stripped/replaced so distinct
  // non-ASCII names (e.g. "А4" vs "Б4") cannot collide on the same XML ID.
  const base =
    replaced === raw ? replaced : `${replaced || "grid"}-${hashString(raw)}`;
  return XML_ID_START_RE.test(base) ? base : `id-${base}`;
};
