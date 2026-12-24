"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getPortalRootDomain,
  validateSubdomainSlug,
} from "@/lib/portal-domains";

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
