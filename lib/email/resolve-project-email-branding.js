import { createAdminClient } from "@/lib/supabase/admin";
import { isPaidSubscriptionStatus } from "@/lib/billing/project-limits";
import { defaultMablyEmailLogoUrl } from "@/lib/email/send-portal-invite-resend";

/**
 * @typedef {{
 *   whiteLabel: boolean;
 *   brandName: string;
 *   logoUrl: string;
 *   fromDisplayName: string;
 *   footerProjectNote: (projectName: string) => string;
 *   supportLineHtml: string;
 *   inviteInProductPhrase: string;
 * }} ProjectEmailBranding
 */

/**
 * Build a Resend `from` value, swapping the display name when possible.
 * @param {string} brandName
 */
export function buildResendFromAddress(brandName) {
  const raw = process.env.RESEND_FROM?.trim() || "";
  const name = String(brandName || "").trim() || "Mably";
  const match = raw.match(/^(.*)<([^>]+)>\s*$/);
  if (match) {
    const address = match[2].trim();
    if (!address) return raw;
    const safeName = name.replace(/"/g, "");
    return `${safeName} <${address}>`;
  }
  if (raw.includes("@")) {
    const safeName = name.replace(/"/g, "");
    return `${safeName} <${raw}>`;
  }
  return raw;
}

/**
 * Extract a project UUID from a safe `next` path like `/project/<uuid>/dashboard`.
 * @param {string | null | undefined} nextPath
 * @returns {string | null}
 */
export function extractProjectIdFromNextPath(nextPath) {
  if (typeof nextPath !== "string") return null;
  const match = nextPath.match(
    /^\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|\?|$)/i
  );
  return match ? match[1] : null;
}

/**
 * Resolve Pro white-label branding for a freelancer by user id.
 * Returns `{ whiteLabel: true, brandName, logoUrl }` only when on an active Pro plan.
 *
 * @param {string} freelancerId
 * @param {{ fallbackLogoUrl?: string | null }} [opts]
 * @returns {Promise<{ whiteLabel: boolean; brandName: string; logoUrl: string }>}
 */
export async function resolveFreelancerProBranding(freelancerId, opts = {}) {
  const fid = typeof freelancerId === "string" ? freelancerId.trim() : "";
  if (!fid) return { whiteLabel: false, brandName: "Mably", logoUrl: "" };

  const admin = createAdminClient();
  if (!admin) return { whiteLabel: false, brandName: "Mably", logoUrl: "" };

  const [{ data: sub }, { data: profile }] = await Promise.all([
    admin
      .from("freelancer_subscriptions")
      .select("status, plan_key")
      .eq("user_id", fid)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("business_name, business_logo_url, full_name")
      .eq("id", fid)
      .maybeSingle(),
  ]);

  const plan = String(sub?.plan_key ?? "").toLowerCase();
  const paid = isPaidSubscriptionStatus(sub?.status);
  if (!paid || plan !== "pro") {
    return { whiteLabel: false, brandName: "Mably", logoUrl: "" };
  }

  const brandName =
    (typeof profile?.business_name === "string" && profile.business_name.trim()) ||
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    "Your studio";

  const rawLogo =
    (typeof profile?.business_logo_url === "string" &&
      profile.business_logo_url.trim()) ||
    (typeof opts.fallbackLogoUrl === "string" && opts.fallbackLogoUrl.trim()) ||
    "";

  const logoUrl =
    rawLogo && (rawLogo.startsWith("https://") || rawLogo.startsWith("http://"))
      ? rawLogo
      : "";

  return { whiteLabel: true, brandName, logoUrl };
}

/**
 * Resolve logo + sender branding for project notification / invite emails.
 * White-label (no Mably) only when the project owner is on an active Pro plan.
 *
 * @param {string} projectId
 * @returns {Promise<ProjectEmailBranding>}
 */
export async function resolveProjectEmailBranding(projectId) {
  const mablyLogo = defaultMablyEmailLogoUrl();
  /** @type {ProjectEmailBranding} */
  const mably = {
    whiteLabel: false,
    brandName: "Mably",
    logoUrl: "",
    poweredByLogoUrl: mablyLogo,
    fromDisplayName: "Mably",
    footerProjectNote: (projectName) =>
      `You’re receiving this because you’re on the project “${projectName}” in Mably.`,
    supportLineHtml:
      'Questions? <a href="mailto:support@mably.io" style="color:#000000;font-weight:600;text-decoration:underline;">Contact support</a>.',
    inviteInProductPhrase: " in Mably",
    showPoweredByMably: true,
  };

  const pid = typeof projectId === "string" ? projectId.trim() : "";
  if (!pid) return mably;

  const admin = createAdminClient();
  if (!admin) return mably;

  const { data: project, error: pErr } = await admin
    .from("projects")
    .select("freelancer_id, logo_url")
    .eq("id", pid)
    .maybeSingle();

  if (pErr || !project?.freelancer_id) {
    if (pErr) console.error("[email-branding] project:", pErr.message);
    return mably;
  }

  const ownerId = String(project.freelancer_id);

  const [{ data: sub }, { data: profile }] = await Promise.all([
    admin
      .from("freelancer_subscriptions")
      .select("status, plan_key")
      .eq("user_id", ownerId)
      .maybeSingle(),
    admin
      .from("profiles")
      .select("business_name, business_logo_url, full_name")
      .eq("id", ownerId)
      .maybeSingle(),
  ]);

  const plan = String(sub?.plan_key ?? "").toLowerCase();
  const paid = isPaidSubscriptionStatus(sub?.status);
  if (!paid || plan !== "pro") {
    const business =
      typeof profile?.business_name === "string" ? profile.business_name.trim() : "";
    const firstName =
      typeof profile?.full_name === "string"
        ? profile.full_name.trim().split(/\s+/)[0] || ""
        : "";
    const senderLabel = business || firstName;
    return {
      ...mably,
      fromDisplayName: senderLabel ? `${senderLabel} via Mably` : "Mably",
      showPoweredByMably: true,
    };
  }

  const businessName =
    (typeof profile?.business_name === "string" && profile.business_name.trim()) ||
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    "Your studio";

  const businessLogo =
    (typeof profile?.business_logo_url === "string" &&
      profile.business_logo_url.trim()) ||
    (typeof project.logo_url === "string" && project.logo_url.trim()) ||
    "";

  const logoUrl =
    businessLogo &&
    (businessLogo.startsWith("https://") || businessLogo.startsWith("http://"))
      ? businessLogo
      : "";

  return {
    whiteLabel: true,
    brandName: businessName,
    logoUrl,
    fromDisplayName: businessName,
    footerProjectNote: (projectName) =>
      `You’re receiving this because you’re on the project “${projectName}”.`,
    supportLineHtml:
      "Questions? Reply to this email or message the project team in the portal.",
    inviteInProductPhrase: "",
    showPoweredByMably: false,
  };
}
