import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeHost } from "@/lib/site-hosts";
import { getAppOrigin } from "@/lib/site-urls";
import {
  getPortalRootDomain,
  normalizeSubdomainSlug,
  RESERVED_SUBDOMAINS,
} from "@/lib/portal-domains";
import { isPaidSubscriptionStatus } from "@/lib/billing/project-limits";
import {
  getVercelDomainsConfig,
  removeProjectDomain,
} from "@/lib/vercel-domains";

/**
 * Resolve an incoming request `Host` header to an active `portal_domains` row.
 * For `custom` domains, enforces that the freelancer currently has an active Pro plan.
 *
 * @param {string | null | undefined} host
 * @returns {Promise<{
 *   id: string;
 *   freelancerId: string;
 *   hostname: string;
 *   domainType: "subdomain" | "custom";
 *   subdomainSlug: string | null;
 * } | null>}
 */
export async function resolvePortalDomainByHost(host) {
  const hostname = normalizeHost(host);
  if (!hostname) return null;

  const admin = createAdminClient();
  if (!admin) return null;

  const { data: row } = await admin
    .from("portal_domains")
    .select("id, freelancer_id, hostname, domain_type, subdomain_slug, status")
    .eq("hostname", hostname)
    .eq("status", "active")
    .maybeSingle();

  if (!row?.id || !row?.freelancer_id) return null;

  if (row.domain_type === "custom") {
    const { data: sub } = await admin
      .from("freelancer_subscriptions")
      .select("plan_key, status")
      .eq("user_id", row.freelancer_id)
      .maybeSingle();
    const isPro =
      sub?.plan_key === "pro" && isPaidSubscriptionStatus(sub?.status);
    if (!isPro) return null;
  }

  return {
    id: row.id,
    freelancerId: row.freelancer_id,
    hostname: row.hostname,
    domainType: row.domain_type,
    subdomainSlug: row.subdomain_slug ?? null,
  };
}

/**
 * Fetch all portal domains for a freelancer (for Settings → Branding).
 * @param {string} freelancerId
 */
export async function getFreelancerPortalDomains(freelancerId) {
  const fid = typeof freelancerId === "string" ? freelancerId.trim() : "";
  if (!fid) return { subdomain: null, customDomain: null };

  const admin = createAdminClient();
  if (!admin) return { subdomain: null, customDomain: null };

  const { data: rows } = await admin
    .from("portal_domains")
    .select("id, hostname, domain_type, subdomain_slug, status, is_primary, verified_at")
    .eq("freelancer_id", fid)
    .order("created_at", { ascending: true });

  const list = Array.isArray(rows) ? rows : [];
  const subdomain = list.find((r) => r.domain_type === "subdomain") ?? null;
  const customDomain = list.find((r) => r.domain_type === "custom") ?? null;
  return { subdomain, customDomain };
}

/**
 * Return the preferred client-facing portal origin for a freelancer:
 * 1. Active custom domain (if Pro)
 * 2. Active `*.mably.io` subdomain
 * 3. Fallback `getAppOrigin()` (`https://app.mably.io`)
 *
 * @param {string | null | undefined} freelancerId
 * @returns {Promise<string>}
 */
export async function getFreelancerPortalOrigin(freelancerId) {
  const fallback = getAppOrigin() || "https://app.mably.io";
  const fid = typeof freelancerId === "string" ? freelancerId.trim() : "";
  if (!fid) return fallback;

  const admin = createAdminClient();
  if (!admin) return fallback;

  const [{ data: rows }, { data: sub }] = await Promise.all([
    admin
      .from("portal_domains")
      .select("hostname, domain_type, status")
      .eq("freelancer_id", fid)
      .eq("status", "active"),
    admin
      .from("freelancer_subscriptions")
      .select("plan_key, status")
      .eq("user_id", fid)
      .maybeSingle(),
  ]);

  const active = Array.isArray(rows) ? rows : [];
  const isPro =
    sub?.plan_key === "pro" && isPaidSubscriptionStatus(sub?.status);

  if (isPro) {
    const custom = active.find((r) => r.domain_type === "custom");
    if (custom?.hostname) return `https://${custom.hostname}`;
  }

  const subdomain = active.find((r) => r.domain_type === "subdomain");
  if (subdomain?.hostname) return `https://${subdomain.hostname}`;

  return fallback;
}

/**
 * Ensure a freelancer has a `*.mably.io` subdomain row (idempotent).
 * Used for new signups / onboarding or on-demand in Settings.
 *
 * @param {string} freelancerId
 * @param {{ businessName?: string | null; fullName?: string | null; email?: string | null }} [hints]
 */
export async function ensureFreelancerSubdomain(freelancerId, hints = {}) {
  const fid = typeof freelancerId === "string" ? freelancerId.trim() : "";
  if (!fid) return null;

  const admin = createAdminClient();
  if (!admin) return null;

  const { data: existing } = await admin
    .from("portal_domains")
    .select("id, hostname, subdomain_slug, status")
    .eq("freelancer_id", fid)
    .eq("domain_type", "subdomain")
    .maybeSingle();

  if (existing?.id) return existing;

  const rawSource =
    (typeof hints.businessName === "string" && hints.businessName.trim()) ||
    (typeof hints.fullName === "string" && hints.fullName.trim()) ||
    (typeof hints.email === "string" && hints.email.split("@")[0]) ||
    "studio";

  let base = normalizeSubdomainSlug(rawSource).slice(0, 28).replace(/-+$/, "");
  if (base.length < 3 || RESERVED_SUBDOMAINS.has(base)) {
    base = `studio-${fid.replace(/-/g, "").slice(0, 6)}`;
  }

  const root = getPortalRootDomain();
  let candidate = base;
  for (let suffix = 2; suffix < 100; suffix++) {
    const hostname = `${candidate}.${root}`;
    const { data: clash } = await admin
      .from("portal_domains")
      .select("id")
      .or(`subdomain_slug.eq.${candidate},hostname.eq.${hostname}`)
      .maybeSingle();
    if (!clash && !RESERVED_SUBDOMAINS.has(candidate)) {
      const { data: inserted } = await admin
        .from("portal_domains")
        .insert({
          freelancer_id: fid,
          hostname,
          domain_type: "subdomain",
          subdomain_slug: candidate,
          status: "active",
          is_primary: true,
          verified_at: new Date().toISOString(),
        })
        .select("id, hostname, subdomain_slug, status")
        .maybeSingle();
      if (inserted?.id) return inserted;
    }
    candidate = `${base.slice(0, 24)}-${suffix}`;
  }

  return null;
}

/**
 * Detach and remove any custom portal domains owned by a freelancer.
 * Called when a subscription downgrades off Pro or is canceled/revoked.
 * Best-effort on Vercel API errors so billing webhooks never fail.
 *
 * @param {string} freelancerId
 * @returns {Promise<{ ok: boolean; removed: string[] }>}
 */
export async function cleanupCustomPortalDomainsForFreelancer(freelancerId) {
  const fid = typeof freelancerId === "string" ? freelancerId.trim() : "";
  if (!fid) return { ok: true, removed: [] };

  const admin = createAdminClient();
  if (!admin) return { ok: false, removed: [] };

  const { data: rows, error } = await admin
    .from("portal_domains")
    .select("id, hostname")
    .eq("freelancer_id", fid)
    .eq("domain_type", "custom");

  if (error) {
    console.error("[portal-domains] cleanup lookup failed:", error.message);
    return { ok: false, removed: [] };
  }

  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return { ok: true, removed: [] };

  const hasVercel = Boolean(getVercelDomainsConfig());
  const removed = [];

  for (const row of list) {
    if (hasVercel && row.hostname) {
      const detached = await removeProjectDomain(row.hostname);
      if (!detached.ok) {
        console.warn(
          "[portal-domains] failed to detach custom domain from Vercel on downgrade:",
          row.hostname,
          detached.error
        );
      }
    }

    const { error: delErr } = await admin
      .from("portal_domains")
      .delete()
      .eq("id", row.id);

    if (delErr) {
      console.error(
        "[portal-domains] failed to delete custom domain row on downgrade:",
        row.hostname,
        delErr.message
      );
    } else if (row.hostname) {
      removed.push(row.hostname);
    }
  }

  return { ok: true, removed };
}
