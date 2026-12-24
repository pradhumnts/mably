import {
  getAppHosts,
  getMarketingHosts,
  isLocalDevHost,
  normalizeHost,
} from "@/lib/site-hosts";

export const RESERVED_SUBDOMAINS = new Set([
  "app",
  "www",
  "reply",
  "api",
  "mail",
  "admin",
  "blog",
  "docs",
  "help",
  "support",
  "status",
  "billing",
  "auth",
  "login",
  "signup",
  "portal",
  "mably",
  "static",
  "assets",
  "cdn",
  "dev",
  "staging",
  "test",
  "demo",
  "beta",
  "dashboard",
  "settings",
  "projects",
  "clients",
  "messages",
]);

export function getPortalRootDomain() {
  return (
    process.env.NEXT_PUBLIC_PORTAL_ROOT_DOMAIN?.trim().toLowerCase() ||
    "mably.io"
  );
}

/**
 * Normalize raw input into a candidate subdomain slug.
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeSubdomainSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

/**
 * Validate a normalized subdomain slug.
 * @param {string} slug
 * @returns {{ ok: true, slug: string } | { ok: false, error: string }}
 */
export function validateSubdomainSlug(raw) {
  const slug = normalizeSubdomainSlug(raw);
  if (slug.length < 3) {
    return { ok: false, error: "Subdomain must be at least 3 characters." };
  }
  if (slug.length > 32) {
    return { ok: false, error: "Subdomain must be 32 characters or fewer." };
  }
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) {
    return {
      ok: false,
      error: "Use only lowercase letters, numbers, and hyphens.",
    };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    return { ok: false, error: "That subdomain is reserved." };
  }
  return { ok: true, slug };
}

/**
 * Extract `<slug>` from `<slug>.mably.io` if the host is a studio subdomain.
 * Excludes marketing hosts (mably.io, www.mably.io), app hosts (app.mably.io),
 * and reserved system subdomains (e.g. reply.mably.io).
 *
 * @param {string | null | undefined} host
 * @returns {string | null}
 */
export function extractPortalSubdomainSlug(host) {
  const normalized = normalizeHost(host);
  if (!normalized || isLocalDevHost(normalized)) return null;
  if (getMarketingHosts().includes(normalized)) return null;
  if (getAppHosts().includes(normalized)) return null;

  const root = getPortalRootDomain();
  const suffix = `.${root}`;
  if (!normalized.endsWith(suffix)) return null;

  const slug = normalized.slice(0, -suffix.length);
  // Only single-level subdomains (no nested dots) and not reserved
  if (!slug || slug.includes(".") || RESERVED_SUBDOMAINS.has(slug)) return null;
  return slug;
}

/**
 * True if `host` is a `<slug>.mably.io` studio portal subdomain.
 * @param {string | null | undefined} host
 */
export function isPortalSubdomainHost(host) {
  return Boolean(extractPortalSubdomainSlug(host));
}

/**
 * True if `host` is a client-portal tenant host — either a `<slug>.mably.io`
 * subdomain or a Pro custom domain (any non-local, non-marketing, non-app host).
 *
 * @param {string | null | undefined} host
 */
export function isTenantPortalHost(host) {
  const normalized = normalizeHost(host);
  if (!normalized || isLocalDevHost(normalized)) return false;
  if (getMarketingHosts().includes(normalized)) return false;
  if (getAppHosts().includes(normalized)) return false;
  // Ignore Vercel preview deployment URLs (*.vercel.app) so preview deploys act like app host
  if (normalized.endsWith(".vercel.app")) return false;
  return true;
}
