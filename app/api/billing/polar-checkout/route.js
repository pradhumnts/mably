import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkoutErrorMessageFromPayload } from "@/lib/billing/format-polar-api-error";
import { AGENCY_INCLUDED_SEATS } from "@/lib/billing/workspace-seats";
import {
  getPolarAccessToken,
  getPolarApiBase,
  getPolarRequestHeaders,
  getPolarServer,
  resolvePolarCheckoutProductId,
} from "@/lib/billing/polar-env";

export const runtime = "nodejs";

/**
 * Create a Polar hosted checkout session (server-side).
 * Body: `{ "plan": "growth" | "pro", "interval"?: "month" | "year" }`
 */
export async function POST(request) {
  const token = getPolarAccessToken();
  if (!token) {
    return NextResponse.json({ error: "POLAR_ACCESS_TOKEN is not set" }, { status: 500 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawPlan = String(body?.plan ?? "").toLowerCase();
  const plan = rawPlan === "pro" || rawPlan === "agency" ? "pro" : "growth";
  const interval = String(body?.interval ?? "").toLowerCase() === "year" ? "year" : "month";

  const productId = resolvePolarCheckoutProductId(plan, { interval });
  if (!productId) {
    const envVar =
      plan === "pro"
        ? interval === "year"
          ? "POLAR_PRODUCT_ID_PRO_YEARLY"
          : "POLAR_PRODUCT_ID_PRO"
        : interval === "year"
          ? "POLAR_PRODUCT_ID_GROWTH_YEARLY"
          : "POLAR_PRODUCT_ID_GROWTH";
    return NextResponse.json({ error: `Missing ${envVar}` }, { status: 500 });
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, "") ?? "";
  const successUrl = site ? `${site}/settings?tab=subscription` : undefined;
  const returnUrl = site ? `${site}/settings?tab=subscription` : undefined;

  const checkoutBody = {
    products: [productId],
    // Agency ("pro") is seat-based. Polar's Agency price has a 3-seat minimum (the included seats),
    // so checkout must start at AGENCY_INCLUDED_SEATS. Growth is fixed-price; omit `seats` there
    // so Polar doesn't reject fixed-price checkout.
    ...(plan === "pro" ? { seats: AGENCY_INCLUDED_SEATS } : {}),
    customer_email: user.email,
    external_customer_id: user.id,
    metadata: {
      supabase_user_id: user.id,
      billing_interval: interval,
    },
    customer_metadata: {
      supabase_user_id: user.id,
    },
    ...(successUrl ? { success_url: successUrl } : {}),
    ...(returnUrl ? { return_url: returnUrl } : {}),
  };

  const res = await fetch(`${getPolarApiBase()}/checkouts/`, {
    method: "POST",
    headers: getPolarRequestHeaders(token, { json: true }),
    body: JSON.stringify(checkoutBody),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("[polar] checkout create:", res.status, json);
    const env = getPolarServer();
    let message = checkoutErrorMessageFromPayload(json);
    const lower = message?.toLowerCase() ?? "";

    if (res.status === 401 || lower.includes("invalid_token") || lower.includes("invalid token")) {
      message =
        `Polar rejected POLAR_ACCESS_TOKEN (invalid_token). With POLAR_SERVER=${env}, create a new Organization Access Token in the ${env} Polar dashboard (Settings → Developers) and update POLAR_ACCESS_TOKEN. Sandbox and production tokens are not interchangeable.`;
    } else if (lower.includes("does not exist")) {
      message += ` Your app is using Polar ${env} (POLAR_SERVER=${env}). Product IDs and access tokens must come from the same environment.`;
    }

    const clientStatus = res.status === 401 || res.status === 403 ? res.status : 502;
    return NextResponse.json({ error: message }, { status: clientStatus });
  }

  if (!json.url) {
    return NextResponse.json({ error: "No checkout URL returned" }, { status: 502 });
  }

  return NextResponse.json({ url: json.url });
}
