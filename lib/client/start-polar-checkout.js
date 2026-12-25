import { checkoutErrorMessageFromPayload } from "@/lib/billing/format-polar-api-error";
import { trackEvent } from "@/lib/analytics/client";

/**
 * Start Polar hosted checkout (redirects away on success).
 * @param {{ plan: "growth" | "pro"; interval?: "month" | "year" }} opts
 */
export async function startPolarCheckout({ plan, interval = "month" }) {
  const raw = String(plan ?? "").toLowerCase();
  const normalizedPlan = raw === "pro" || raw === "agency" ? "pro" : "growth";
  const normalizedInterval = String(interval ?? "").toLowerCase() === "year" ? "year" : "month";

  trackEvent("checkout_started", {
    plan: normalizedPlan,
    interval: normalizedInterval,
  });

  const res = await fetch("/api/billing/polar-checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      plan: normalizedPlan,
      interval: normalizedInterval,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    trackEvent("checkout_failed", {
      plan: normalizedPlan,
      interval: normalizedInterval,
      error: checkoutErrorMessageFromPayload(json, "Could not start checkout"),
    });
    throw new Error(checkoutErrorMessageFromPayload(json, "Could not start checkout"));
  }
  if (!json.url) {
    trackEvent("checkout_failed", {
      plan: normalizedPlan,
      interval: normalizedInterval,
      error: "No checkout URL returned",
    });
    throw new Error("No checkout URL returned");
  }
  window.location.href = json.url;
}
