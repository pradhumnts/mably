/**
 * Polar Billing env (never log secrets).
 * Use sandbox tokens + sandbox product IDs with POLAR_SERVER=sandbox.
 * Production tokens/products are not interchangeable with sandbox.
 *
 * Current 2-plan catalog (all with 14-day free trial):
 * - Growth (freelancers, 1 seat, fixed price):
 *     POLAR_PRODUCT_ID_GROWTH        ($19/mo)
 *     POLAR_PRODUCT_ID_GROWTH_YEARLY ($144/yr)
 * - Agency (teams, internal plan_key "pro", seat-based: 3 seats included, extra $10/mo):
 *     POLAR_PRODUCT_ID_PRO           ($39/mo)
 *     POLAR_PRODUCT_ID_PRO_YEARLY    ($300/yr)
 *
 * Legacy Starter & founding product IDs are still recognized in
 * `polarProductIdToPlanKey` so existing subscribers continue to work.
 */

/**
 * Pin Polar API contract so requests don't silently follow "Current"
 * when Polar ships quarterly versions (first switch: 2026-10 on Oct 1).
 * @see https://polar.sh/docs
 */
export const POLAR_API_VERSION = "2026-04";

/**
 * Headers for Polar REST API calls (auth + pinned version).
 * @param {string} token
 * @param {{ json?: boolean }} [opts] — set json when sending a JSON body
 */
export function getPolarRequestHeaders(token, opts = {}) {
  return {
    Authorization: `Bearer ${token}`,
    "Polar-Version": POLAR_API_VERSION,
    ...(opts.json ? { "Content-Type": "application/json" } : {}),
  };
}

export function getPolarServer() {
  const raw =
    process.env.POLAR_SERVER?.trim().toLowerCase() ??
    process.env.NEXT_PUBLIC_POLAR_SERVER?.trim().toLowerCase() ??
    "sandbox";
  return raw === "production" ? "production" : "sandbox";
}

export function getPolarApiBase() {
  return getPolarServer() === "production"
    ? "https://api.polar.sh/v1"
    : "https://sandbox-api.polar.sh/v1";
}

export function getPolarAccessToken() {
  return process.env.POLAR_ACCESS_TOKEN?.trim() ?? "";
}

/**
 * Token used for POST /v1/customer-sessions/ (customer portal).
 * Polar requires scope `customer_sessions:write` on the Organization Access Token.
 * If your main OAT cannot include that scope, set a dedicated token here.
 */
export function getPolarTokenForCustomerSessions() {
  return process.env.POLAR_CUSTOMER_SESSIONS_TOKEN?.trim() || getPolarAccessToken();
}

export function getPolarWebhookSecret() {
  return process.env.POLAR_WEBHOOK_SECRET?.trim() ?? "";
}

// Legacy Starter product IDs (recognized for existing Starter accounts)
export function getPolarProductStarter() {
  return process.env.POLAR_PRODUCT_ID_STARTER?.trim() ?? "";
}

export function getPolarProductStarterFounding() {
  return process.env.POLAR_PRODUCT_ID_STARTER_FOUNDING?.trim() ?? "";
}

// Growth (freelancers)
export function getPolarProductGrowth() {
  return process.env.POLAR_PRODUCT_ID_GROWTH?.trim() ?? "";
}

export function getPolarProductGrowthYearly() {
  return process.env.POLAR_PRODUCT_ID_GROWTH_YEARLY?.trim() ?? "";
}

export function getPolarProductGrowthFounding() {
  return process.env.POLAR_PRODUCT_ID_GROWTH_FOUNDING?.trim() ?? "";
}

// Agency (teams — internal plan_key: "pro")
export function getPolarProductPro() {
  return process.env.POLAR_PRODUCT_ID_PRO?.trim() ?? "";
}

export function getPolarProductProYearly() {
  return process.env.POLAR_PRODUCT_ID_PRO_YEARLY?.trim() ?? "";
}

export function getPolarProductProFounding() {
  return (
    process.env.POLAR_PRODUCT_ID_PRO_FOUNDING?.trim() ||
    process.env.POLAR_PRODUCT_ID_PRO_FOUNDING_2?.trim() ||
    ""
  );
}

/**
 * @param {"growth" | "pro"} plan
 * @param {{ interval?: "month" | "year" }} [opts]
 */
export function resolvePolarCheckoutProductId(plan, opts = {}) {
  const yearly = opts.interval === "year";
  if (plan === "pro") {
    return yearly ? getPolarProductProYearly() : getPolarProductPro();
  }
  return yearly ? getPolarProductGrowthYearly() : getPolarProductGrowth();
}

/** Optional org UUID for list APIs if your token spans multiple orgs. */
export function getPolarOrganizationId() {
  return process.env.POLAR_ORGANIZATION_ID?.trim() ?? "";
}

/** Map Polar product id → internal plan key ("starter" | "growth" | "pro") */
export function polarProductIdToPlanKey(productId) {
  if (!productId) return null;
  const id = String(productId);
  if (id === getPolarProductStarter() || id === getPolarProductStarterFounding()) {
    return "starter";
  }
  if (
    id === getPolarProductGrowth() ||
    id === getPolarProductGrowthYearly() ||
    id === getPolarProductGrowthFounding()
  ) {
    return "growth";
  }
  if (
    id === getPolarProductPro() ||
    id === getPolarProductProYearly() ||
    id === getPolarProductProFounding()
  ) {
    return "pro";
  }
  return null;
}

/**
 * @param {string | null | undefined} plan
 * @returns {"starter" | "growth" | "pro" | null}
 */
export function normalizePlanKey(plan) {
  const key = String(plan ?? "").toLowerCase();
  if (key === "pro" || key === "agency") return "pro";
  if (key === "growth") return "growth";
  if (key === "starter") return "starter";
  return null;
}

/**
 * Human-readable plan name for UI.
 * Internal `pro` is branded as `Agency`.
 * @param {string | null | undefined} planKey
 * @returns {string}
 */
export function formatPlanDisplayName(planKey) {
  const key = String(planKey ?? "").toLowerCase();
  if (key === "pro" || key === "agency") return "Agency";
  if (key === "growth") return "Growth";
  if (key === "starter") return "Starter";
  return "—";
}
