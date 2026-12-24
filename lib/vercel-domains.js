/**
 * Thin wrapper around Vercel's Domains API for attaching customer portal
 * domains to the Mably project. Server-only.
 *
 * Env:
 * - VERCEL_API_TOKEN   (required) token with access to the project
 * - VERCEL_PROJECT_ID  (required) project id or name
 * - VERCEL_TEAM_ID     (optional) needed when the project belongs to a team
 */

const VERCEL_API = "https://api.vercel.com";

import { VERCEL_CNAME_TARGET } from "@/lib/portal-domains";
export { VERCEL_CNAME_TARGET };

export function getVercelDomainsConfig() {
  const token = process.env.VERCEL_API_TOKEN?.trim();
  const projectId = process.env.VERCEL_PROJECT_ID?.trim();
  const teamId = process.env.VERCEL_TEAM_ID?.trim() || "";
  if (!token || !projectId) return null;
  return { token, projectId, teamId };
}

async function vercelRequest(method, path, { query = {}, body } = {}) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) {
    return { ok: false, status: 0, error: "Vercel domains API is not configured" };
  }

  const params = new URLSearchParams();
  if (cfg.teamId) params.set("teamId", cfg.teamId);
  for (const [k, v] of Object.entries(query)) {
    if (v != null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();

  try {
    const res = await fetch(`${VERCEL_API}${path}${qs ? `?${qs}` : ""}`, {
      method,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error?.message || `Vercel API ${res.status}`,
        code: json?.error?.code || null,
      };
    }
    return { ok: true, status: res.status, data: json };
  } catch (e) {
    return { ok: false, status: 0, error: e?.message || "Vercel request failed" };
  }
}

/**
 * Attach a domain to the Mably project.
 * Returns { ok, verified, verification } on success.
 */
export async function addProjectDomain(hostname) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) return { ok: false, error: "Vercel domains API is not configured" };
  const r = await vercelRequest("POST", `/v10/projects/${encodeURIComponent(cfg.projectId)}/domains`, {
    body: { name: hostname },
  });
  if (!r.ok) {
    // Already attached to this project is fine: treat as success.
    if (r.code === "domain_already_in_use" || r.status === 409) {
      return { ok: true, alreadyAttached: true };
    }
    return { ok: false, error: r.error, code: r.code };
  }
  return {
    ok: true,
    verified: Boolean(r.data?.verified),
    verification: r.data?.verification || [],
  };
}

/** Project-level state: { verified, ... }. */
export async function getProjectDomain(hostname) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) return { ok: false, error: "Vercel domains API is not configured" };
  const r = await vercelRequest(
    "GET",
    `/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(hostname)}`
  );
  if (!r.ok) return { ok: false, status: r.status, error: r.error };
  return { ok: true, verified: Boolean(r.data?.verified), verification: r.data?.verification || [] };
}

/** Ask Vercel to re-check the domain's ownership verification. */
export async function verifyProjectDomain(hostname) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) return { ok: false, error: "Vercel domains API is not configured" };
  const r = await vercelRequest(
    "POST",
    `/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(hostname)}/verify`
  );
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, verified: Boolean(r.data?.verified) };
}

/**
 * DNS config check: { misconfigured } — true when DNS does not point at Vercel yet.
 */
export async function getDomainDnsConfig(hostname) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) return { ok: false, error: "Vercel domains API is not configured" };
  const r = await vercelRequest("GET", `/v6/domains/${encodeURIComponent(hostname)}/config`, {
    query: { projectIdOrName: cfg.projectId },
  });
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, misconfigured: Boolean(r.data?.misconfigured) };
}

/** Detach a domain from the Mably project. Missing domains count as removed. */
export async function removeProjectDomain(hostname) {
  const cfg = getVercelDomainsConfig();
  if (!cfg) return { ok: false, error: "Vercel domains API is not configured" };
  const r = await vercelRequest(
    "DELETE",
    `/v9/projects/${encodeURIComponent(cfg.projectId)}/domains/${encodeURIComponent(hostname)}`
  );
  if (!r.ok && r.status !== 404) return { ok: false, error: r.error };
  return { ok: true };
}
