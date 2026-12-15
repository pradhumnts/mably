/**
 * Shared helpers for the lightweight contentEditable rich text used in
 * action descriptions and portal homepage messages.
 */

/** Soft cap for stored homepage message HTML. */
export const MAX_HOMEPAGE_MESSAGE_HTML_LENGTH = 12_000;

/**
 * @param {string | null | undefined} html
 */
export function stripSimpleRichTextHtml(html) {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} value
 */
export function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Normalize homepage message HTML for persistence.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeHomepageMessageForStorage(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const clipped =
    trimmed.length > MAX_HOMEPAGE_MESSAGE_HTML_LENGTH
      ? trimmed.slice(0, MAX_HOMEPAGE_MESSAGE_HTML_LENGTH)
      : trimmed;
  return stripSimpleRichTextHtml(clipped) ? clipped : null;
}

/**
 * Coerce stored value into HTML for the rich-text viewer.
 * Legacy plain-text rows become escaped HTML with line breaks.
 * @param {unknown} raw
 * @returns {string}
 */
export function coerceHomepageMessageHtml(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed;
  return escapeHtml(trimmed).replace(/\r\n|\r|\n/g, "<br>");
}
