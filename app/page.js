import { headers } from "next/headers";
import { LoginScreen } from "@/components/login-screen";
import { sanitizeNextPath } from "@/lib/auth/safe-next-path";
import {
  extractProjectIdFromNextPath,
  resolveFreelancerProBranding,
  resolveProjectEmailBranding,
} from "@/lib/email/resolve-project-email-branding";
import { isTenantPortalHost } from "@/lib/portal-domains";
import { resolvePortalDomainByHost } from "@/lib/portal-domains-server";
import {
  getCanonicalAppUrl,
  getSocialShareMetadata,
} from "@/lib/marketing/social-share-metadata";

async function resolveSignInBranding(projectId) {
  if (projectId) {
    const resolved = await resolveProjectEmailBranding(projectId);
    if (resolved.whiteLabel) {
      return {
        whiteLabel: true,
        brandName: resolved.brandName,
        logoUrl: resolved.logoUrl,
      };
    }
    return null;
  }

  const hdrs = await headers();
  const host = hdrs.get("host") || "";
  if (!isTenantPortalHost(host)) return null;

  const domain = await resolvePortalDomainByHost(host);
  if (!domain?.freelancerId) return null;

  const resolved = await resolveFreelancerProBranding(domain.freelancerId);
  if (!resolved.whiteLabel) return null;

  return {
    whiteLabel: true,
    brandName: resolved.brandName,
    logoUrl: resolved.logoUrl,
  };
}

const title = "Mably — Simple client portal for freelancers";
const description =
  "Sign in to Mably or create an account. One branded client portal for files, feedback, approvals, and project handoff.";

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const rawNext = Array.isArray(sp?.next) ? sp.next[0] : sp?.next;
  const next = sanitizeNextPath(typeof rawNext === "string" ? rawNext : undefined) ?? null;
  const projectId = extractProjectIdFromNextPath(next);

  const base = {
    title: "Sign in or create account",
    description,
    ...getSocialShareMetadata({
      title,
      description,
      url: getCanonicalAppUrl(),
    }),
    // app.mably.io root is a login screen — keep it out of Google so it doesn't
    // compete with the mably.io marketing homepage for brand/home queries.
    // No canonical either: noindex + canonical send conflicting signals.
    robots: { index: false, follow: true },
    alternates: {},
  };

  const branding = await resolveSignInBranding(projectId);
  if (!branding) return base;

  return {
    ...base,
    title: `Sign in — ${branding.brandName}`,
    ...(branding.logoUrl
      ? {
          icons: {
            icon: [{ url: branding.logoUrl }],
            apple: [{ url: branding.logoUrl }],
          },
        }
      : {}),
  };
}

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = sanitizeNextPath(typeof rawNext === "string" ? rawNext : undefined) ?? null;
  const rawIntent = Array.isArray(sp.intent) ? sp.intent[0] : sp.intent;
  const intent = rawIntent === "portal" || rawIntent === "signup" ? rawIntent : null;

  const projectId = extractProjectIdFromNextPath(next);
  const branding = await resolveSignInBranding(projectId);

  return <LoginScreen next={next} intent={intent} branding={branding} />;
}
