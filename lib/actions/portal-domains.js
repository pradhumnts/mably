"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  customDomainDnsName,
  getPortalRootDomain,
  validateCustomPortalHostname,
  validateSubdomainSlug,
} from "@/lib/portal-domains";
import { isPaidSubscriptionStatus } from "@/lib/billing/project-limits";
import {
  addProjectDomain,
  getDomainDnsConfig,
  getProjectDomain,
  getVercelDomainsConfig,
  removeProjectDomain,
  VERCEL_CNAME_TARGET,
  verifyProjectDomain,
} from "@/lib/vercel-domains";

async function requireProFreelancer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const admin = createAdminClient();
  if (!admin) return { error: "Server configuration error" };

  const { data: sub } = await admin
    .from("freelancer_subscriptions")
    .select("plan_key, status")
    .eq("user_id", user.id)
    .maybeSingle();
  const isPro = sub?.plan_key === "pro" && isPaidSubscriptionStatus(sub?.status);
  if (!isPro) return { error: "Custom domains are available on the Agency plan." };

  return { user, admin };
}

/** Build the DNS instructions shown in Settings for a pending domain. */
function dnsInstructions(hostname, verification) {
  return {
    cname: {
      type: "CNAME",
      name: customDomainDnsName(hostname),
      value: VERCEL_CNAME_TARGET,
    },
    // Vercel TXT records, present only when the domain is owned by another Vercel account.
    txt: (verification || []).map((v) => ({
      type: v.type || "TXT",
      name: v.domain || v.name || "",
      value: v.value || "",
    })),
  };
}

/**
 * Start a custom portal domain for a Pro freelancer. Subdomains only.
 * @param {string} rawHostname
 */
export async function addCustomPortalDomain(rawHostname) {
  const gate = await requireProFreelancer();
  if (gate.error) return { ok: false, error: gate.error };
  const { user, admin } = gate;

  if (!getVercelDomainsConfig()) {
    return { ok: false, error: "Custom domains are not configured on the server yet." };
  }

  const checked = validateCustomPortalHostname(rawHostname);
  if (!checked.ok) return { ok: false, error: checked.error };
  const hostname = checked.hostname;

  const { data: existingCustom } = await admin
    .from("portal_domains")
    .select("id")
    .eq("freelancer_id", user.id)
    .eq("domain_type", "custom")
    .maybeSingle();
  if (existingCustom?.id) {
    return { ok: false, error: "Remove your current custom domain before adding another." };
  }

  // Claim the hostname first so two studios can't race for it.
  const { data: row, error: insertErr } = await admin
    .from("portal_domains")
    .insert({
      freelancer_id: user.id,
      hostname,
      domain_type: "custom",
      subdomain_slug: null,
      status: "pending",
      is_primary: false,
    })
    .select("id")
    .maybeSingle();
  if (insertErr || !row?.id) {
    return { ok: false, error: "That domain is already in use." };
  }

  const added = await addProjectDomain(hostname);
  if (!added.ok) {
    await admin.from("portal_domains").delete().eq("id", row.id);
    return { ok: false, error: added.error || "Could not add the domain to Mably." };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    hostname,
    status: "pending",
    dns: dnsInstructions(hostname, added.verification),
  };
}

/**
 * Re-check DNS and ownership for the freelancer's pending custom domain.
 * Promotes it to `active` once Vercel reports it verified and DNS points at Vercel.
 */
export async function refreshCustomPortalDomain() {
  const gate = await requireProFreelancer();
  if (gate.error) return { ok: false, error: gate.error };
  const { user, admin } = gate;

  const { data: row } = await admin
    .from("portal_domains")
    .select("id, hostname, status")
    .eq("freelancer_id", user.id)
    .eq("domain_type", "custom")
    .maybeSingle();
  if (!row?.id) return { ok: false, error: "No custom domain set up yet." };

  const project = await getProjectDomain(row.hostname);
  if (!project.ok) return { ok: false, error: project.error };

  let verified = project.verified;
  let verification = project.verification;
  if (!verified) {
    const v = await verifyProjectDomain(row.hostname);
    if (v.ok) verified = v.verified;
  }

  const dns = await getDomainDnsConfig(row.hostname);
  const dnsOk = dns.ok && !dns.misconfigured;
  const active = verified && dnsOk;
  const nextStatus = active ? "active" : "pending";

  await admin
    .from("portal_domains")
    .update({
      status: nextStatus,
      verified_at: active ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);

  revalidatePath("/settings");
  return {
    ok: true,
    hostname: row.hostname,
    status: nextStatus,
    dnsOk,
    verified,
    dns: dnsInstructions(row.hostname, verification),
  };
}

/**
 * Remove the freelancer's custom domain from the DB and from Vercel.
 */
export async function removeCustomPortalDomain() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Server configuration error" };

  const { data: row } = await admin
    .from("portal_domains")
    .select("id, hostname")
    .eq("freelancer_id", user.id)
    .eq("domain_type", "custom")
    .maybeSingle();
  if (!row?.id) return { ok: true };

  const detached = await removeProjectDomain(row.hostname);
  if (!detached.ok) return { ok: false, error: detached.error };

  await admin.from("portal_domains").delete().eq("id", row.id);
  revalidatePath("/settings");
  return { ok: true };
}

/**
 * Update the signed-in freelancer's `<slug>.mably.io` portal subdomain.
 * @param {string} rawSlug
 */
export async function updatePortalSubdomain(rawSlug) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const checked = validateSubdomainSlug(rawSlug);
  if (!checked.ok) return { ok: false, error: checked.error };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Server configuration error" };

  const root = getPortalRootDomain();
  const hostname = `${checked.slug}.${root}`;

  // Check if taken by someone else
  const { data: clash } = await admin
    .from("portal_domains")
    .select("id, freelancer_id")
    .or(`subdomain_slug.eq.${checked.slug},hostname.eq.${hostname}`)
    .maybeSingle();

  if (clash && clash.freelancer_id !== user.id) {
    return { ok: false, error: "That subdomain is already taken." };
  }

  const { data: existing } = await admin
    .from("portal_domains")
    .select("id")
    .eq("freelancer_id", user.id)
    .eq("domain_type", "subdomain")
    .maybeSingle();

  if (existing?.id) {
    const { error } = await admin
      .from("portal_domains")
      .update({
        subdomain_slug: checked.slug,
        hostname,
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) {
      return { ok: false, error: error.message || "Failed to update subdomain" };
    }
  } else {
    const { error } = await admin.from("portal_domains").insert({
      freelancer_id: user.id,
      hostname,
      domain_type: "subdomain",
      subdomain_slug: checked.slug,
      status: "active",
      is_primary: true,
      verified_at: new Date().toISOString(),
    });
    if (error) {
      return { ok: false, error: error.message || "Failed to save subdomain" };
    }
  }

  revalidatePath("/settings");
  return { ok: true, slug: checked.slug, hostname };
}
