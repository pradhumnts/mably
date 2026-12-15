/** Max custom shortcut pills on the portal dashboard. */
export const MAX_DASHBOARD_CUSTOM_SHORTCUTS = 6;

/**
 * @param {unknown} value
 * @returns {string}
 */
function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Allow absolute http(s) URLs or site-relative paths.
 * @param {string} raw
 * @returns {string | null}
 */
export function normalizeDashboardShortcutHref(raw) {
  const href = cleanText(raw);
  if (!href) return null;

  if (href.startsWith("/")) {
    if (href.startsWith("//")) return null;
    if (/\s/.test(href)) return null;
    return href.slice(0, 2000);
  }

  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().slice(0, 2000);
  } catch {
    return null;
  }
}

/**
 * @param {unknown} raw
 * @returns {{ id: string; label: string; href: string }[]}
 */
export function normalizeDashboardCustomShortcuts(raw) {
  if (!Array.isArray(raw)) return [];

  /** @type {{ id: string; label: string; href: string }[]} */
  const out = [];
  const seen = new Set();

  for (const item of raw) {
    if (out.length >= MAX_DASHBOARD_CUSTOM_SHORTCUTS) break;
    if (!item || typeof item !== "object") continue;

    const label = cleanText(/** @type {{ label?: unknown }} */ (item).label).slice(0, 40);
    const href = normalizeDashboardShortcutHref(
      /** @type {{ href?: unknown }} */ (item).href
    );
    if (!label || !href) continue;

    let id = cleanText(/** @type {{ id?: unknown }} */ (item).id).slice(0, 64);
    if (!id) id = `custom-${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);

    out.push({ id, label, href });
  }

  return out;
}
