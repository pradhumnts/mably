"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreditCard } from "lucide-react";
import { toast } from "sonner";
import {
  PolarPlanPickerContent,
  PolarPlanPickerDialog,
} from "@/components/billing/polar-plan-picker-dialog";
import { formatPlanDisplayName } from "@/lib/billing/polar-env";
import { trackEvent, setPersonProperties } from "@/lib/analytics/client";

function formatUtcDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Subscription / Polar billing UI (used from Settings → Subscription).
 * @param {{
 *   polarConfigured: boolean;
 *   initialSubscription: object | null;
 *   autoSyncFromPolar?: boolean;
 *   onSubscriptionSynced?: () => void;
 *   checkoutPlan?: "growth" | "pro" | null;
 * }} props
 */
export function BillingPageClient({
  polarConfigured,
  initialSubscription,
  autoSyncFromPolar = false,
  onSubscriptionSynced,
  checkoutPlan = null,
}) {
  const [portalLoading, setPortalLoading] = useState(false);
  const [subscription, setSubscription] = useState(initialSubscription);
  const [reconcileLoading, setReconcileLoading] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [portalScopeHelpOpen, setPortalScopeHelpOpen] = useState(false);
  const [portalScopeHelp, setPortalScopeHelp] = useState({ docsUrl: "", requiredScope: "" });
  const onSubscriptionSyncedRef = useRef(onSubscriptionSynced);
  onSubscriptionSyncedRef.current = onSubscriptionSynced;

  useEffect(() => {
    setSubscription(initialSubscription);
  }, [initialSubscription]);

  useEffect(() => {
    if (!autoSyncFromPolar) return;

    let cancelled = false;
    const delaysMs = [0, 1500, 3500];

    (async () => {
      setReconcileLoading(true);
      let lastError = null;
      let lastSubscription = null;
      let synced = false;

      try {
        for (let i = 0; i < delaysMs.length; i++) {
          if (cancelled) return;
          if (delaysMs[i] > 0) {
            await new Promise((r) => setTimeout(r, delaysMs[i]));
          }
          if (cancelled) return;

          try {
            const res = await fetch("/api/billing/reconcile", { method: "POST" });
            const json = await res.json().catch(() => ({}));
            if (cancelled) return;
            if (!res.ok) {
              lastError = new Error(json.error ?? "Could not refresh");
              continue;
            }
            lastSubscription = json.subscription ?? null;
            setSubscription(lastSubscription);
            if (json.synced || lastSubscription) {
              synced = true;
              break;
            }
          } catch (e) {
            lastError = e;
          }
        }

        if (cancelled) return;
        if (synced) {
          if (lastSubscription) {
            trackEvent("subscription_synced", {
              plan: lastSubscription.plan_key || null,
              status: lastSubscription.status || null,
              source: "settings_reconcile",
            });
            setPersonProperties({
              plan: lastSubscription.plan_key || "free",
              subscription_status: lastSubscription.status || "none",
              has_subscription: true,
            });
          }
          onSubscriptionSyncedRef.current?.();
        } else if (lastError && !lastSubscription) {
          toast.error(lastError?.message ?? "Could not sync subscription from Polar");
        }
      } finally {
        if (!cancelled) setReconcileLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [autoSyncFromPolar]);

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        if (json.code === "insufficient_scope") {
          setPortalScopeHelp({
            docsUrl: json.docs_url ?? "https://polar.sh/docs/integrate/oat",
            requiredScope: json.required_scope ?? "customer_sessions:write",
          });
          setPortalScopeHelpOpen(true);
          throw new Error(
            "Your Polar token needs the customer_sessions:write scope to open the customer portal."
          );
        }
        throw new Error(json.error ?? "Could not open portal");
      }
      window.location.href = json.url;
    } catch (e) {
      toast.error(e?.message ?? "Portal session failed");
    } finally {
      setPortalLoading(false);
    }
  };

  const status = String(subscription?.status || "").toLowerCase();
  const isTrialing = status === "trialing";
  const isPaidLike = status === "active" || isTrialing || status === "past_due";
  const canManage = Boolean(subscription);
  const currentPlan = subscription?.plan_key ?? null;
  const currentPlanDisplay = formatPlanDisplayName(currentPlan);
  const isSubscribed = isPaidLike;
  const formattedPeriodEnd = formatUtcDate(subscription?.current_period_end);
  const statusLabel = isTrialing
    ? "Trialing"
    : status
      ? status.replaceAll("_", " ")
      : "—";

  return (
    <>
      <div className="space-y-8">
        {!polarConfigured ? (
          <Card className="border-amber-500/40 bg-amber-500/5">
            <CardHeader>
              <CardTitle className="text-base">Configure Polar</CardTitle>
              <CardDescription>
                Set server env <code className="text-xs">POLAR_ACCESS_TOKEN</code>,{" "}
                <code className="text-xs">POLAR_WEBHOOK_SECRET</code>,{" "}
                <code className="text-xs">POLAR_PRODUCT_ID_GROWTH</code>,{" "}
                <code className="text-xs">POLAR_PRODUCT_ID_GROWTH_YEARLY</code>,{" "}
                <code className="text-xs">POLAR_PRODUCT_ID_PRO</code>, and{" "}
                <code className="text-xs">POLAR_PRODUCT_ID_PRO_YEARLY</code> (and{" "}
                <code className="text-xs">POLAR_SERVER=sandbox|production</code>), then redeploy.
                When creating the Organization Access Token in Polar, include the{" "}
                <code className="text-xs">customer_sessions:write</code> scope so “Manage
                subscription” can open the customer portal.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : null}

        {subscription ? (
          <div className="space-y-3">
            <div className="flex flex-row flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-medium leading-none">Current subscription</h3>
                <p className="text-sm text-muted-foreground">
                  Plan:{" "}
                  <span className="font-medium text-foreground">{currentPlanDisplay}</span>{" "}
                  · Status:{" "}
                  <span className="font-medium text-foreground capitalize">{statusLabel}</span>
                  {Number(subscription.seats) >= 1 ? (
                    <>
                      {" "}
                      · Seats:{" "}
                      <span className="font-medium text-foreground">
                        {Math.floor(Number(subscription.seats))}
                        {isTrialing ? " on trial" : " active"}
                      </span>
                    </>
                  ) : null}
                </p>
                {isTrialing ? (
                  <p className="text-xs text-muted-foreground">
                    You&apos;re on a 14-day free trial
                    {formattedPeriodEnd ? ` until ${formattedPeriodEnd}` : ""}. Portal clients stay
                    free.
                  </p>
                ) : currentPlan === "pro" ? (
                  <p className="text-xs text-muted-foreground">
                    Includes 3 team seats; extra seats are $10/mo each. Portal clients stay free.
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {canManage ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => void openPortal()}
                    disabled={portalLoading || reconcileLoading}
                  >
                    <CreditCard className="h-4 w-4" />
                    {portalLoading ? "Opening…" : "Manage subscription"}
                  </Button>
                ) : null}
                <Button size="sm" onClick={() => setUpgradeModalOpen(true)} disabled={!polarConfigured}>
                  {isSubscribed ? "Change plan" : "Try Mably for Free"}
                </Button>
              </div>
            </div>
            {formattedPeriodEnd && !isTrialing ? (
              <p className="text-xs text-muted-foreground">Current period ends: {formattedPeriodEnd}</p>
            ) : null}
          </div>
        ) : null}

        {!isSubscribed && polarConfigured ? (
          <div className="overflow-visible">
            <PolarPlanPickerContent
              polarConfigured={polarConfigured}
              currentPlanKey={null}
              useUpgradeCtas={false}
              defaultPlan={checkoutPlan}
            />
          </div>
        ) : null}
      </div>

      <Dialog open={portalScopeHelpOpen} onOpenChange={setPortalScopeHelpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enable Polar customer portal</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3 text-left">
                <p>
                  Polar returned <strong>insufficient_scope</strong>. The token your server uses must
                  include <code className="text-xs">{portalScopeHelp.requiredScope}</code> to create a
                  customer session.
                </p>
                <ol className="list-decimal space-y-2 pl-4 text-muted-foreground">
                  <li>Open Polar → your organization → Settings → Developers.</li>
                  <li>Create a new Organization Access Token (or replace the old one).</li>
                  <li>
                    Enable scope <code className="text-xs">{portalScopeHelp.requiredScope}</code>{" "}
                    (and keep scopes needed for checkout, e.g. checkouts).
                  </li>
                  <li>
                    Set <code className="text-xs">POLAR_ACCESS_TOKEN</code> to the new value (or set{" "}
                    <code className="text-xs">POLAR_CUSTOMER_SESSIONS_TOKEN</code> for portal only) and
                    redeploy.
                  </li>
                </ol>
                <p>
                  <a
                    href={portalScopeHelp.docsUrl || "https://polar.sh/docs/integrate/oat"}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    Polar docs: Organization Access Tokens
                  </a>
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <PolarPlanPickerDialog
        open={upgradeModalOpen}
        onOpenChange={setUpgradeModalOpen}
        polarConfigured={polarConfigured}
        currentPlanKey={currentPlan}
        useUpgradeCtas={isSubscribed}
        defaultPlan={checkoutPlan}
        title={isSubscribed ? "Change your plan" : "Try Mably for Free"}
        description={
          currentPlan
            ? `You are currently on the ${currentPlanDisplay} plan.`
            : "14-day free trial · Cancel anytime."
        }
      />
    </>
  );
}
